#include "M5Capsule.h"
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <math.h>
#include <string.h>

constexpr float hitThresholdG = 0.55f;
constexpr float reverseThresholdG = 0.18f;
constexpr float baselineFollow = 0.08f;
constexpr unsigned long sampleIntervalMs = 10;
constexpr unsigned long cooldownMs = 180;
constexpr unsigned long reverseHoldMs = 9;

constexpr uint8_t powerHoldPin = 46;
constexpr uint8_t ledPin = 13;
constexpr unsigned long ledDurationMs = 100;
constexpr uint8_t ringBellId = 4;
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
unsigned long lastSampleMs = 0;
bool reversing = false;
unsigned long reverseStartMs = 0;
bool ledActive = false;
unsigned long ledStartMs = 0;

void setup() {
    // WAKEボタンを離した後もバッテリー給電を維持する。
    pinMode(powerHoldPin, OUTPUT);
    digitalWrite(powerHoldPin, HIGH);

    Serial.begin(115200);

    auto cfg = M5.config();
    cfg.internal_imu = true;
    cfg.internal_spk = false;
    cfg.internal_mic = false;
    M5Capsule.begin(cfg);
    pinMode(ledPin, OUTPUT);
    digitalWrite(ledPin, LOW);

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

    espNowReady = esp_now_add_peer(&peer) == ESP_OK;
    if (!espNowReady) {
        Serial.println("Failed to register ESP-NOW broadcast peer.");
    }
}

void loop() {
    const auto updated = M5.Imu.update();
    const unsigned long now = millis();
    if (ledActive && now - ledStartMs >= ledDurationMs) {
        digitalWrite(ledPin, LOW);
        ledActive = false;
    }
    if (!(updated & m5::IMU_Class::sensor_mask_accel) ||
        now - lastSampleMs < sampleIntervalMs) {
        delay(1);
        return;
    }
    lastSampleMs = now;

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

    const float dx = ax - averageX;
    const float dy = ay - averageY;
    const float dz = az - averageZ;
    averageX += baselineFollow * dx;
    averageY += baselineFollow * dy;
    averageZ += baselineFollow * dz;

    // 測定ログで正方向のピークが共通していた3軸の方向に投影する。
    const float forwardG = (dx + dy + dz) * 0.577350269f;

    if (!armed && forwardG <= -reverseThresholdG) {
        if (!reversing) {
            reversing = true;
            reverseStartMs = now;
        }
        if (now - reverseStartMs >= reverseHoldMs) {
            armed = true;
        }
    } else {
        reversing = false;
    }

    if (armed && forwardG >= hitThresholdG) {
        armed = false;
        reversing = false;
        // 待ち時間中のピークは破棄し、遅れて送信しない。
        if (hasHit && now - lastHitMs < cooldownMs) {
            return;
        }
        hasHit = true;
        lastHitMs = now;

        if (espNowReady) {
            if (esp_now_send(broadcastMac, &ringBellId, sizeof(ringBellId)) == ESP_OK) {
                digitalWrite(ledPin, HIGH);
                ledStartMs = millis();
                ledActive = true;
            } else {
                Serial.println("ESP-NOW send failed.");
            }
        }
        Serial.printf("HAND BELL: %.2f g\n", forwardG);
    }
}
