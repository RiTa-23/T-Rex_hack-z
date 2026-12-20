#include <Arduino.h>
#include "M5Capsule.h"
#include <WiFi.h>
#include <esp_now.h>
#include <esp_arduino_version.h>
#include <esp_wifi.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <string.h>

constexpr uint8_t inputPin = 3;
constexpr uint8_t ledPin = 13;
constexpr unsigned long ledDurationMs = 100;
constexpr uint8_t powerHoldPin = 46;
constexpr uint8_t gpioEventId = 2;
constexpr uint8_t wifiChannel = 1;
constexpr unsigned int buzzerFrequencyHz = 4000;
constexpr unsigned int buzzerDurationMs = 100;
const uint8_t broadcastMac[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

TaskHandle_t senderTask = nullptr;
bool ledActive = false;
unsigned long ledStartMs = 0;
QueueHandle_t gradeQueue = nullptr;

#if ESP_ARDUINO_VERSION_MAJOR >= 3
using SenderInfo = esp_now_recv_info_t;
#else
using SenderInfo = uint8_t;
#endif

void onGrade(const SenderInfo*, const uint8_t* data, int length);
void onGrade(const SenderInfo*, const uint8_t* data, int length) {
    if (length == 2 && data[0] == gpioEventId && data[1] >= 1 && data[1] <= 3) {
        xQueueOverwrite(gradeQueue, data + 1);
    }
}

void IRAM_ATTR onContactRise() {
    static bool hasEdge = false;
    static TickType_t lastEdge = 0;
    const TickType_t now = xTaskGetTickCountFromISR();
    // 最初の立ち上がりを記録し、直後の接点の跳ね返りを抑える。
    if (hasEdge && now - lastEdge < pdMS_TO_TICKS(12)) {
        return;
    }
    hasEdge = true;
    lastEdge = now;
    BaseType_t taskWoken = pdFALSE;
    vTaskNotifyGiveFromISR(senderTask, &taskWoken);
    if (taskWoken == pdTRUE) {
        portYIELD_FROM_ISR();
    }
}

QueueHandle_t sendResults = nullptr;

// 接点割り込みで起床し、LEDやブザーの処理中でも先に送信を要求する。
void sendHits(void*) {
    for (;;) {
        ulTaskNotifyTake(pdFALSE, portMAX_DELAY);
        const esp_err_t result = esp_now_send(broadcastMac, &gpioEventId, sizeof(gpioEventId));
        // ログとブザーが遅れても次の打撃を待たせない。
        xQueueSend(sendResults, &result, 0);
    }
}

void setup() {
    // バッテリー駆動時に CAPSULE の電源を保持する
    pinMode(powerHoldPin, OUTPUT);
    digitalWrite(powerHoldPin, HIGH);

    Serial.begin(115200);
    auto cfg = M5.config();
    cfg.internal_imu = false;
    M5Capsule.begin(cfg);

    pinMode(inputPin, INPUT);  // 外付けプルダウン抵抗を使用
    pinMode(ledPin, OUTPUT);
    analogWrite(ledPin, 0);

    if (!WiFi.mode(WIFI_STA) ||
        esp_wifi_set_channel(wifiChannel, WIFI_SECOND_CHAN_NONE) != ESP_OK ||
        esp_now_init() != ESP_OK) {
        Serial.println("ESP-NOW initialization failed.");
        return;
    }

    esp_now_peer_info_t peer{};
    memcpy(peer.peer_addr, broadcastMac, sizeof(broadcastMac));
    peer.channel = wifiChannel;
    peer.ifidx = WIFI_IF_STA;

    if (esp_now_add_peer(&peer) != ESP_OK) {
        Serial.println("Failed to register ESP-NOW broadcast peer.");
        return;
    }

    gradeQueue = xQueueCreate(1, sizeof(uint8_t));
    if (!gradeQueue || esp_now_register_recv_cb(onGrade) != ESP_OK) {
        Serial.println("LED feedback unavailable");
    }
    sendResults = xQueueCreate(8, sizeof(esp_err_t));
    if (!sendResults ||
        xTaskCreatePinnedToCore(sendHits, "sendHits", 4096, nullptr,
                                uxTaskPriorityGet(nullptr) + 1, &senderTask, xPortGetCoreID()) != pdPASS) {
        Serial.println("Send task initialization failed.");
        return;
    }
    attachInterrupt(digitalPinToInterrupt(inputPin), onContactRise, RISING);
}

void loop() {
    esp_err_t result;
    if (!senderTask) {
        delay(100);
        return;
    }
    const bool sent = xQueueReceive(sendResults, &result, pdMS_TO_TICKS(5)) == pdTRUE;
    uint8_t grade;
    if (gradeQueue && xQueueReceive(gradeQueue, &grade, 0) == pdTRUE) {
        // ぴったりは全点灯、いいねは約10%、おしいは直ちに消灯する。
        const uint8_t brightness = grade == 1 ? 255 : grade == 2 ? 26 : 0;
        analogWrite(ledPin, brightness);
        ledStartMs = millis();
        ledActive = brightness != 0;
    } else if (ledActive && millis() - ledStartMs >= ledDurationMs) {
        analogWrite(ledPin, 0);
        ledActive = false;
    }
    if (!sent) {
        return;
    }
    if (result == ESP_OK) {
        Serial.println("GPIO3 HIGH: ESP-NOW event 2 queued.");
    } else {
        Serial.printf("ESP-NOW send error: %d\n", static_cast<int>(result));
    }
    M5Capsule.Speaker.tone(buzzerFrequencyHz, buzzerDurationMs);
}
