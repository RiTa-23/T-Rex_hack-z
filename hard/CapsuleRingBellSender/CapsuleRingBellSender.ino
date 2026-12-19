#include "M5Capsule.h"
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <math.h>
#include <string.h>

constexpr float hitThresholdG = 0.62f;
constexpr float reverseThresholdG = 0.15f;
constexpr float baselineFollow = 0.08f;
constexpr unsigned long cooldownMs = 70;
constexpr unsigned long reverseHoldMs = 12;

constexpr uint8_t powerHoldPin = 46;
constexpr uint8_t ringBellId = 4;
constexpr uint8_t wifiChannel = 1;
const uint8_t broadcastMac[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

float averageX = 0.0f;
float averageY = 0.0f;
float averageZ = 0.0f;
bool baselineReady = false;
bool armed = true;
bool reversing = false;
unsigned long reverseStartMs = 0;
unsigned long lastHitMs = 0;
bool hitDirectionReady = false;
float hitDirectionX = 0.0f;
float hitDirectionY = 0.0f;
float hitDirectionZ = 0.0f;
bool espNowReady = false;

void setup() {
    // WAKEボタンを離した後もバッテリー給電を維持する。
    pinMode(powerHoldPin, OUTPUT);
    digitalWrite(powerHoldPin, HIGH);

    Serial.begin(115200);

    auto cfg = M5.config();
    cfg.internal_imu = true;
    cfg.internal_spk = false;
    M5Capsule.begin(cfg);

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
    // 最初に検出した振りの向きを基準に、加速度変化を投影する。
    const float forwardG = hitDirectionReady
        ? dx * hitDirectionX + dy * hitDirectionY + dz * hitDirectionZ
        : shockG;
    // 短い反動で再検出しないよう、逆向きの加速度が続いたときに再待機する。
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

    if (armed && forwardG >= hitThresholdG &&
        (!hitDirectionReady || now - lastHitMs >= cooldownMs)) {
        if (!hitDirectionReady) {
            hitDirectionX = dx / shockG;
            hitDirectionY = dy / shockG;
            hitDirectionZ = dz / shockG;
            hitDirectionReady = true;
        }
        armed = false;
        reversing = false;
        lastHitMs = now;

        if (espNowReady &&
            esp_now_send(broadcastMac, &ringBellId, sizeof(ringBellId)) != ESP_OK) {
            Serial.println("ESP-NOW send failed.");
        }

        Serial.printf("RING BELL: %.2f g\n", shockG);
    }
}
