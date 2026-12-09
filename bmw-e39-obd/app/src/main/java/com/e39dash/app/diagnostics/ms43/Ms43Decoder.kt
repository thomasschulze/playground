package com.e39dash.app.diagnostics.ms43

import com.e39dash.app.domain.ChannelReading
import com.e39dash.app.domain.DashChannel

/** Turns a validated status-block response into physical values. */
object Ms43Decoder {
    fun decode(block: StatusBlock, frame: ByteArray): Map<DashChannel, ChannelReading> =
        Ms43Channels.inBlock(block).mapNotNull { definition ->
            val raw = definition.type.read(frame, definition.byteIndex) ?: return@mapNotNull null
            definition.channel to ChannelReading(definition.factor * raw + definition.offset, definition.verification)
        }.toMap()
}
