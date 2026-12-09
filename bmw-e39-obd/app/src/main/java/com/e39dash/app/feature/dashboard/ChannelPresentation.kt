package com.e39dash.app.feature.dashboard

import androidx.annotation.StringRes
import com.e39dash.app.R
import com.e39dash.app.domain.DashChannel
import java.util.Locale

/** How a channel appears on a tile: label, unit and decimals. */
data class ChannelPresentation(@param:StringRes val labelRes: Int, @param:StringRes val unitRes: Int, val decimals: Int)

fun DashChannel.presentation(): ChannelPresentation = when (this) {
    DashChannel.RPM -> ChannelPresentation(R.string.channel_rpm, R.string.unit_rpm, 0)

    DashChannel.VEHICLE_SPEED -> ChannelPresentation(R.string.channel_speed, R.string.unit_kmh, 0)

    DashChannel.PEDAL -> ChannelPresentation(R.string.channel_pedal, R.string.unit_degree, 1)

    DashChannel.THROTTLE -> ChannelPresentation(R.string.channel_throttle, R.string.unit_degree, 1)

    DashChannel.AIR_MASS -> ChannelPresentation(R.string.channel_air_mass, R.string.unit_kgh, 1)

    DashChannel.INTAKE_AIR_TEMP -> ChannelPresentation(R.string.channel_intake_air, R.string.unit_celsius, 0)

    DashChannel.COOLANT_TEMP -> ChannelPresentation(R.string.channel_coolant, R.string.unit_celsius, 0)

    DashChannel.OIL_TEMP -> ChannelPresentation(R.string.channel_oil, R.string.unit_celsius, 0)

    DashChannel.RADIATOR_OUTLET_TEMP -> ChannelPresentation(R.string.channel_radiator_out, R.string.unit_celsius, 0)

    DashChannel.IGNITION_ANGLE -> ChannelPresentation(R.string.channel_ignition, R.string.unit_crank_degree, 1)

    DashChannel.INJECTION_TIME -> ChannelPresentation(R.string.channel_injection, R.string.unit_ms, 2)

    DashChannel.IDLE_INTEGRATOR -> ChannelPresentation(R.string.channel_idle_integrator, R.string.unit_percent, 1)

    DashChannel.IDLE_ACTUATOR -> ChannelPresentation(R.string.channel_idle_actuator, R.string.unit_percent, 1)

    DashChannel.VANOS_INTAKE_ACTUAL -> ChannelPresentation(R.string.channel_vanos_intake, R.string.unit_crank_degree, 1)

    DashChannel.VANOS_INTAKE_TARGET -> ChannelPresentation(R.string.channel_vanos_intake, R.string.unit_crank_degree, 1)

    DashChannel.VANOS_EXHAUST_ACTUAL -> ChannelPresentation(
        R.string.channel_vanos_exhaust,
        R.string.unit_crank_degree,
        1,
    )

    DashChannel.VANOS_EXHAUST_TARGET -> ChannelPresentation(
        R.string.channel_vanos_exhaust,
        R.string.unit_crank_degree,
        1,
    )

    DashChannel.IGNITION_VOLTAGE -> ChannelPresentation(R.string.channel_kl15, R.string.unit_volt, 1)

    DashChannel.LAMBDA_INTEGRATOR_1 -> ChannelPresentation(R.string.channel_lambda_1, R.string.unit_factor, 3)

    DashChannel.LAMBDA_INTEGRATOR_2 -> ChannelPresentation(R.string.channel_lambda_2, R.string.unit_factor, 3)

    DashChannel.ENGINE_LOAD -> ChannelPresentation(R.string.channel_load, R.string.unit_mg_stroke, 0)

    DashChannel.KNOCK_SIGNAL_2 -> ChannelPresentation(R.string.channel_knock_2, R.string.unit_volt, 2)

    DashChannel.KNOCK_SIGNAL_5 -> ChannelPresentation(R.string.channel_knock_5, R.string.unit_volt, 2)

    DashChannel.FAN_DUTY -> ChannelPresentation(R.string.channel_fan, R.string.unit_percent, 0)

    DashChannel.AMBIENT_PRESSURE -> ChannelPresentation(R.string.channel_ambient_pressure, R.string.unit_hpa, 0)

    DashChannel.BATTERY_VOLTAGE -> ChannelPresentation(R.string.channel_battery, R.string.unit_volt, 1)
}

/** `null` until the first answer arrived: shown as a dash, never as a fake zero. */
fun formatReading(value: Double?, decimals: Int, locale: Locale): String =
    value?.let { String.format(locale, "%.${decimals}f", it) } ?: "–"
