package com.e39dash.app.domain

/** Every live value the dashboard can show. Where a value comes from is the diagnostics layer's business. */
enum class DashChannel {
    RPM,
    VEHICLE_SPEED,
    PEDAL,
    THROTTLE,
    AIR_MASS,
    INTAKE_AIR_TEMP,
    COOLANT_TEMP,
    OIL_TEMP,
    RADIATOR_OUTLET_TEMP,
    IGNITION_ANGLE,
    INJECTION_TIME,
    IDLE_INTEGRATOR,
    IDLE_ACTUATOR,
    VANOS_INTAKE_ACTUAL,
    VANOS_EXHAUST_ACTUAL,
    VANOS_INTAKE_TARGET,
    VANOS_EXHAUST_TARGET,
    IGNITION_VOLTAGE,
    LAMBDA_INTEGRATOR_1,
    LAMBDA_INTEGRATOR_2,
    ENGINE_LOAD,
    KNOCK_SIGNAL_2,
    KNOCK_SIGNAL_5,
    FAN_DUTY,
    AMBIENT_PRESSURE,
    BATTERY_VOLTAGE,
}

/**
 * How well a channel's byte offset and scaling are confirmed. The UI marks
 * [SGBD_ONLY] values so nothing looks more certain than it is.
 */
enum class Verification {
    /** BMW SGBD definition, decoded from a real MS43 capture and confirmed by an independent tool. */
    CROSS_CHECKED,

    /** BMW SGBD definition only, not yet seen in a real capture. */
    SGBD_ONLY,
}

data class ChannelReading(val value: Double, val verification: Verification)

/** The latest value of every channel read so far, merged across status blocks. */
data class LiveSnapshot(val readings: Map<DashChannel, ChannelReading>, val capturedAtElapsedMillis: Long) {
    operator fun get(channel: DashChannel): ChannelReading? = readings[channel]

    /** Below this speed the DME reports cranking or a stalled engine, not a running one. */
    val isEngineRunning: Boolean
        get() = (readings[DashChannel.RPM]?.value ?: 0.0) >= RUNNING_RPM

    companion object {
        const val RUNNING_RPM = 400.0
        val EMPTY = LiveSnapshot(emptyMap(), capturedAtElapsedMillis = 0L)
    }
}
