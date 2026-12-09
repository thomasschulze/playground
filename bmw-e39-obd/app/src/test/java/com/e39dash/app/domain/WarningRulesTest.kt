package com.e39dash.app.domain

import org.junit.Assert.assertEquals
import org.junit.Test

class WarningRulesTest {
    @Test
    fun `coolant is cold, normal, warning and alarm`() {
        assertEquals(GaugeLevel.COLD, level(DashChannel.COOLANT_TEMP, 45.0))
        assertEquals(GaugeLevel.NORMAL, level(DashChannel.COOLANT_TEMP, 105.0))
        assertEquals(GaugeLevel.WARNING, level(DashChannel.COOLANT_TEMP, 113.0))
        assertEquals(GaugeLevel.ALARM, level(DashChannel.COOLANT_TEMP, 120.0))
    }

    @Test
    fun `battery thresholds depend on whether the engine runs`() {
        assertEquals(GaugeLevel.NORMAL, level(DashChannel.BATTERY_VOLTAGE, 12.4, rpm = 0.0))
        assertEquals(GaugeLevel.ALARM, level(DashChannel.BATTERY_VOLTAGE, 12.4, rpm = 800.0))
    }

    private fun level(channel: DashChannel, value: Double, rpm: Double = 800.0): GaugeLevel {
        val readings = mapOf(
            channel to ChannelReading(value, Verification.CROSS_CHECKED),
            DashChannel.RPM to ChannelReading(rpm, Verification.CROSS_CHECKED),
        )
        return WarningRules.levelOf(channel, LiveSnapshot(readings, capturedAtElapsedMillis = 0L))
    }
}
