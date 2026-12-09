package com.e39dash.app.domain

/** Threshold state of a value. Screens map it to colours; the rules live in [WarningRules]. */
enum class GaugeLevel {
    COLD,
    NORMAL,
    WARNING,
    ALARM,
}

/**
 * Thresholds for the M54. Coolant runs 85–105 °C with the map-controlled
 * thermostat (up to ~110 °C under light load is still normal), the oil
 * stays well below 130 °C in road use, and the alternator holds about 14 V.
 */
object WarningRules {
    fun levelOf(channel: DashChannel, snapshot: LiveSnapshot): GaugeLevel {
        val value = snapshot[channel]?.value ?: return GaugeLevel.NORMAL
        return when (channel) {
            DashChannel.COOLANT_TEMP -> temperatureLevel(value, cold = 70.0, warning = 112.0, alarm = 118.0)
            DashChannel.OIL_TEMP -> temperatureLevel(value, cold = 60.0, warning = 130.0, alarm = 140.0)
            DashChannel.BATTERY_VOLTAGE -> batteryLevel(value, snapshot.isEngineRunning)
            DashChannel.RPM -> if (value >= RPM_LIMIT) GaugeLevel.WARNING else GaugeLevel.NORMAL
            else -> GaugeLevel.NORMAL
        }
    }

    private fun temperatureLevel(value: Double, cold: Double, warning: Double, alarm: Double): GaugeLevel = when {
        value >= alarm -> GaugeLevel.ALARM
        value >= warning -> GaugeLevel.WARNING
        value < cold -> GaugeLevel.COLD
        else -> GaugeLevel.NORMAL
    }

    private fun batteryLevel(volts: Double, engineRunning: Boolean): GaugeLevel = if (engineRunning) {
        when {
            volts > 15.0 || volts < 12.5 -> GaugeLevel.ALARM
            volts < 13.2 -> GaugeLevel.WARNING
            else -> GaugeLevel.NORMAL
        }
    } else {
        when {
            volts < 11.8 -> GaugeLevel.ALARM
            volts < 12.2 -> GaugeLevel.WARNING
            else -> GaugeLevel.NORMAL
        }
    }

    private const val RPM_LIMIT = 6300.0
}
