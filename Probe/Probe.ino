// Dedicated ESP32 DevKit V1 measurement unit. See README before wiring.
#include <Arduino.h>
const int sense = 34;
const float gain = 3.0f; // 20k upper and 10k lower divider
void setup() {
  Serial.begin(115200);
  analogSetPinAttenuation(sense, ADC_11db);
}
void loop() {
  uint32_t sum = 0;
  for (int i=0; i<32; ++i) {
    sum += analogReadMilliVolts(sense);
    delay(2);
  }
  Serial.printf("{\"volts\":%.3f}\n", gain * sum / 32000.0f);
  delay(150);
}
