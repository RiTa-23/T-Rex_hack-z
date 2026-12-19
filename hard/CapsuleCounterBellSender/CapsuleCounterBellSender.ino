#include <Arduino.h>
#include "M5Capsule.h"
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <string.h>

constexpr uint8_t inputPin = 3;
constexpr uint8_t powerHoldPin = 46;
constexpr uint8_t ringBellId = 4;
constexpr uint8_t wifiChannel = 1;
constexpr unsigned long contactReleaseMs = 50;
const uint8_t broadcastMac[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

TaskHandle_t senderTask = nullptr;

void IRAM_ATTR onContactChange() {
    static bool hasSentContact = false;
    static bool releaseSeen = false;
    static TickType_t releaseStart = 0;
    const TickType_t now = xTaskGetTickCountFromISR();
    if (digitalRead(inputPin) == LOW) {
        releaseStart = now;
        releaseSeen = true;
        return;
    }
    // LOWが続いて離れたと確認できた接点だけ、次の打撃として数える。
    const bool released = releaseSeen && now - releaseStart >= pdMS_TO_TICKS(contactReleaseMs);
    releaseSeen = false;
    if (hasSentContact && !released) {
        return;
    }
    hasSentContact = true;
    BaseType_t taskWoken = pdFALSE;
    vTaskNotifyGiveFromISR(senderTask, &taskWoken);
    if (taskWoken == pdTRUE) {
        portYIELD_FROM_ISR();
    }
}

void setup() {
    // バッテリー駆動時に CAPSULE の電源を保持する
    pinMode(powerHoldPin, OUTPUT);
    digitalWrite(powerHoldPin, HIGH);

    Serial.begin(115200);
    auto cfg = M5.config();
    cfg.internal_imu = false;
    cfg.internal_mic = false;
    cfg.internal_spk = false;
    M5Capsule.begin(cfg);

    pinMode(inputPin, INPUT);  // 外付けプルダウン抵抗を使用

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

    senderTask = xTaskGetCurrentTaskHandle();
    attachInterrupt(digitalPinToInterrupt(inputPin), onContactChange, CHANGE);
}

void loop() {
    if (ulTaskNotifyTake(pdFALSE, pdMS_TO_TICKS(20)) == 0) {
        return;
    }
    const esp_err_t result = esp_now_send(broadcastMac, &ringBellId, sizeof(ringBellId));
    if (result == ESP_OK) {
        Serial.println("COUNTER BELL GPIO3 HIGH: ESP-NOW event 4 queued.");
    } else {
        Serial.printf("ESP-NOW send error: %d\n", static_cast<int>(result));
    }
}
