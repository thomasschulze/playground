package com.e39dash.app.diagnostics.ms43

import com.e39dash.app.diagnostics.ds2.Ds2
import com.e39dash.app.domain.ChannelReading
import com.e39dash.app.domain.DashChannel
import com.e39dash.app.domain.Verification
import kotlin.math.roundToInt

/** DS2 commands the app sends to the MS43. */
object Ms43Requests {
    const val IDENT_COMMAND = 0x00
    const val READ_STATUS_BLOCK_COMMAND = 0x0B

    /** Identification; a cheap "is the DME there" check after connecting. Fresh array per call. */
    val identRequest: ByteArray get() = Ds2.telegram(Ds2.DME_ADDRESS, IDENT_COMMAND)
}

/** MS43 status blocks ("Betriebswerte") read with [Ms43Requests.READ_STATUS_BLOCK_COMMAND]. */
enum class StatusBlock(val selector: Int) {
    /** `12 05 0B 03 1F`: 45-byte block with almost every engine value. */
    MAIN(0x03),

    /** `12 05 0B 90 …`: VANOS actual and target positions. */
    VANOS(0x90),
    ;

    /** Fresh array per call, so a caller cannot corrupt the request for others. */
    val request: ByteArray get() = Ds2.telegram(Ds2.DME_ADDRESS, Ms43Requests.READ_STATUS_BLOCK_COMMAND, selector)
}

enum class RawType(val size: Int, private val range: IntRange) {
    U8(1, 0..0xFF),
    S8(1, Byte.MIN_VALUE..Byte.MAX_VALUE),
    U16_BE(2, 0..0xFFFF),
    S16_BE(2, Short.MIN_VALUE..Short.MAX_VALUE),
    ;

    /** Raw value at [byteIndex], or `null` if it would reach into (or past) the checksum byte. */
    fun read(frame: ByteArray, byteIndex: Int): Int? {
        if (!fits(frame, byteIndex)) return null
        val first = frame[byteIndex].toInt() and 0xFF
        return when (this) {
            U8 -> first
            S8 -> first.toByte().toInt()
            U16_BE -> (first shl 8) or (frame[byteIndex + 1].toInt() and 0xFF)
            S16_BE -> ((first shl 8) or (frame[byteIndex + 1].toInt() and 0xFF)).toShort().toInt()
        }
    }

    /** Writes [raw], clamped to this type's range; the inverse of [read]. Never touches the checksum byte. */
    fun write(frame: ByteArray, byteIndex: Int, raw: Int) {
        require(fits(frame, byteIndex)) { "byte $byteIndex does not fit a ${frame.size}-byte frame" }
        val value = raw.coerceIn(range)
        if (size == 1) {
            frame[byteIndex] = value.toByte()
        } else {
            frame[byteIndex] = (value shr 8).toByte()
            frame[byteIndex + 1] = value.toByte()
        }
    }

    private fun fits(frame: ByteArray, byteIndex: Int) = byteIndex >= 0 && byteIndex + size <= frame.size - 1
}

/**
 * Where a value sits in a status block and how to scale it:
 * `physical = factor × raw + physicalOffset`. [byteIndex] counts from the address
 * byte, so the first data byte after the `A0` status is index 3.
 */
data class ChannelDefinition(
    val channel: DashChannel,
    val block: StatusBlock,
    val byteIndex: Int,
    val type: RawType,
    val factor: Double,
    val physicalOffset: Double,
    val verification: Verification,
) {
    /** Physical value from a response frame of [block], or `null` if the frame is too short. */
    fun decode(frame: ByteArray): ChannelReading? =
        type.read(frame, byteIndex)?.let { ChannelReading(factor * it + physicalOffset, verification) }

    /** Writes [physical] as raw value into [frame]; used by the demo to answer like an MS43. */
    fun encode(frame: ByteArray, physical: Double) =
        type.write(frame, byteIndex, ((physical - physicalOffset) / factor).roundToInt())
}

/**
 * Byte positions and scalings of the MS43 status blocks: the only place that
 * knows them. Source: BMW's MS430DS0 SGBD as documented by the Logger43 project
 * (docs/PROTOCOL.md §5), cross-checked against a real MS43 capture, RomRaider and
 * bmwe46oil where marked [Verification.CROSS_CHECKED].
 */
object Ms43Channels {
    private val C = Verification.CROSS_CHECKED
    private val S = Verification.SGBD_ONLY

    val ALL: List<ChannelDefinition> = listOf(
        main(DashChannel.RPM, 3, RawType.U16_BE, 1.0, 0.0, C),
        main(DashChannel.VEHICLE_SPEED, 5, RawType.U8, 1.0, 0.0, S),
        main(DashChannel.PEDAL, 6, RawType.U16_BE, 0.0018311, 0.0, S),
        main(DashChannel.THROTTLE, 8, RawType.U16_BE, 0.0018311, 0.0, C),
        main(DashChannel.AIR_MASS, 10, RawType.U16_BE, 0.25, 0.0, C),
        main(DashChannel.INTAKE_AIR_TEMP, 12, RawType.U8, 0.75, -48.0, C),
        main(DashChannel.COOLANT_TEMP, 13, RawType.U8, 0.75, -48.0, C),
        main(DashChannel.OIL_TEMP, 14, RawType.U8, 0.796, -48.0, C),
        main(DashChannel.RADIATOR_OUTLET_TEMP, 15, RawType.U8, 0.75, -48.0, C),
        main(DashChannel.IGNITION_ANGLE, 16, RawType.U8, -0.375, 72.0, C),
        main(DashChannel.INJECTION_TIME, 17, RawType.U16_BE, 0.0053333, 0.0, C),
        main(DashChannel.IDLE_INTEGRATOR, 19, RawType.S16_BE, 0.0015, 0.0, C),
        main(DashChannel.IDLE_ACTUATOR, 21, RawType.U16_BE, 0.0015, 0.0, C),
        main(DashChannel.VANOS_INTAKE_ACTUAL, 23, RawType.U8, 0.375, 60.0, C),
        // Signedness conflict between SGBD tables; follows the 0B03 row (signed). Verify in the car.
        main(DashChannel.VANOS_EXHAUST_ACTUAL, 24, RawType.S8, -0.375, -60.0, C),
        main(DashChannel.IGNITION_VOLTAGE, 25, RawType.U8, 0.10156, 0.0, C),
        main(DashChannel.LAMBDA_INTEGRATOR_1, 26, RawType.U16_BE, 0.000015259, 0.5, C),
        main(DashChannel.LAMBDA_INTEGRATOR_2, 28, RawType.U16_BE, 0.000015259, 0.5, C),
        main(DashChannel.ENGINE_LOAD, 34, RawType.U16_BE, 0.0212, 0.0, C),
        main(DashChannel.KNOCK_SIGNAL_2, 36, RawType.U16_BE, 0.0000778, 0.0, C),
        main(DashChannel.KNOCK_SIGNAL_5, 38, RawType.U16_BE, 0.0000778, 0.0, C),
        main(DashChannel.FAN_DUTY, 40, RawType.U8, 0.39063, 0.0, C),
        main(DashChannel.AMBIENT_PRESSURE, 41, RawType.U16_BE, 0.08292, 0.0, C),
        main(DashChannel.BATTERY_VOLTAGE, 43, RawType.U8, 0.10156, 0.0, C),
        vanos(DashChannel.VANOS_INTAKE_TARGET, 4, 0.375, 60.0),
        vanos(DashChannel.VANOS_EXHAUST_TARGET, 10, -0.375, -60.0),
    )

    fun inBlock(block: StatusBlock): List<ChannelDefinition> = ALL.filter { it.block == block }

    private fun main(
        channel: DashChannel,
        byteIndex: Int,
        type: RawType,
        factor: Double,
        physicalOffset: Double,
        verification: Verification,
    ) = ChannelDefinition(channel, StatusBlock.MAIN, byteIndex, type, factor, physicalOffset, verification)

    private fun vanos(channel: DashChannel, byteIndex: Int, factor: Double, physicalOffset: Double) =
        ChannelDefinition(channel, StatusBlock.VANOS, byteIndex, RawType.U8, factor, physicalOffset, S)
}
