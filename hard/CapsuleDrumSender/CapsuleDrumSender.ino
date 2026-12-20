#include "M5Capsule.h"
#include <esp32-hal-rgb-led.h>
#include <WiFi.h>
#include <esp_now.h>
#include <esp_arduino_version.h>
#include <esp_wifi.h>
#include <math.h>
#include <string.h>

constexpr float hitThresholdG = 1.9f;
constexpr float rearmThresholdG = 0.8f;
constexpr float baselineFollow = 0.08f;
constexpr unsigned long cooldownMs = 18;

constexpr uint8_t powerHoldPin = 46;
constexpr uint8_t ledPowerPin = 38;
constexpr uint8_t ledPin = 21;
constexpr unsigned long ledDurationMs = 100;
constexpr uint8_t drumId = 1;
constexpr uint8_t wifiChannel = 1;
const uint8_t broadcastMac[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

float averageX = 0.0f;
float averageY = 0.0f;
float averageZ = 0.0f;
bool baselineReady = false;
bool armed = true;
bool hasHit = false;
unsigned long lastHitMs = 0;
bool espNowReady = false;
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
    if (length == 2 && data[0] == drumId && data[1] >= 1 && data[1] <= 3) {
        xQueueOverwrite(gradeQueue, data + 1);
    }
}

void setup() {
    // WAKEボタンを離した後もバッテリー給電を維持する。
    pinMode(powerHoldPin, OUTPUT);
    digitalWrite(powerHoldPin, HIGH);

    Serial.begin(115200);

    auto cfg = M5.config();
    cfg.internal_imu = true;
    M5Capsule.begin(cfg);
    pinMode(ledPowerPin, OUTPUT);
    digitalWrite(ledPowerPin, HIGH);
    neopixelWrite(ledPin, 0, 0, 0);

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

    gradeQueue = xQueueCreate(1, sizeof(uint8_t));
    if (!gradeQueue || esp_now_register_recv_cb(onGrade) != ESP_OK) {
        Serial.println("LED feedback unavailable");
    }
    espNowReady = esp_now_add_peer(&peer) == ESP_OK;
    if (!espNowReady) {
        Serial.println("Failed to register ESP-NOW broadcast peer.");
    }
}

void checkHit() {
    const auto updated = M5.Imu.update();
    if (!(updated & m5::IMU_Class::sensor_mask_accel)) {
        delay(1);
        return;
    }

    const auto data = M5.Imu.getImuData();
    const float ax = data.accel.x;
    const float ay = data.accel.y;
    const float az = data.accel.z;

    if (!baselineReady) {
        averageX = ax;
        averageY = ay;
        averageZ = az;
        baselineReady = true;
        return;
    }

    // 各軸の移動平均を引き、急な変化の大きさを求める
    const float dx = ax - averageX;
    const float dy = ay - averageY;
    const float dz = az - averageZ;
    const float shockG = sqrtf(dx * dx + dy * dy + dz * dz);

    averageX += baselineFollow * dx;
    averageY += baselineFollow * dy;
    averageZ += baselineFollow * dz;

    const unsigned long now = millis();
    // 打撃の合間に加速度が下がったことは、待ち時間中でも記録する。
    if (shockG < rearmThresholdG) {
        armed = true;
    }

    if (armed && shockG >= hitThresholdG &&
        (!hasHit || now - lastHitMs >= cooldownMs)) {
        armed = false;
        hasHit = true;
        lastHitMs = now;

        if (espNowReady) {
            if (esp_now_send(broadcastMac, &drumId, sizeof(drumId)) != ESP_OK) {
                Serial.println("ESP-NOW send failed.");
            }
        }

        Serial.printf("HIT: %.2f g\n", shockG);
        M5Capsule.Speaker.tone(4000, 30);
    }
}

void loop() {
    // 加速度の判定と打撃の送信をLED更新より先に行う。
    checkHit();
    uint8_t grade;
    if (gradeQueue && xQueueReceive(gradeQueue, &grade, 0) == pdTRUE) {
        // ぴったりは全点灯、いいねは約10%、おしいは直ちに消灯する。
        const uint8_t brightness = grade == 1 ? 255 : grade == 2 ? 26 : 0;
        neopixelWrite(ledPin, 0, brightness, 0);
        ledStartMs = millis();
        ledActive = brightness != 0;
    } else if (ledActive && millis() - ledStartMs >= ledDurationMs) {
        neopixelWrite(ledPin, 0, 0, 0);
        ledActive = false;
    }
}
