package com.e39dash.app.diagnostics.link

import com.e39dash.app.diagnostics.io.ByteStream
import com.e39dash.app.domain.ConnectionTarget
import java.io.IOException

/** Opens the byte pipe to a paired adapter; Bluetooth RFCOMM on Android. */
fun interface ByteStreamOpener {
    @Throws(IOException::class)
    fun open(address: String): ByteStream
}

fun interface LinkFactory {
    /** Creates an unopened link for [target]. May block (Bluetooth connect). */
    @Throws(IOException::class)
    fun create(target: ConnectionTarget): DiagnosticLink
}
