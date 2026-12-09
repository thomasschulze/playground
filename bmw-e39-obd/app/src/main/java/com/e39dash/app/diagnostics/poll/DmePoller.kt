package com.e39dash.app.diagnostics.poll

import com.e39dash.app.diagnostics.ds2.Ds2Response
import com.e39dash.app.diagnostics.ms43.Ms43Decoder
import com.e39dash.app.diagnostics.ms43.Ms43Requests
import com.e39dash.app.diagnostics.ms43.StatusBlock
import com.e39dash.app.domain.LiveSnapshot
import java.io.IOException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow

/**
 * Reads the MS43 status blocks in a loop. The main block goes every cycle; the
 * VANOS block only every [vanosEveryNthCycle]th, because each extra request costs
 * a whole DS2 round trip at 9600 baud.
 */
class DmePoller(
    private val client: Ds2Client,
    private val elapsedMillis: () -> Long,
    private val vanosEveryNthCycle: Int = 4,
    private val maxMissedCycles: Int = 5,
) {
    init {
        require(vanosEveryNthCycle > 0) { "vanosEveryNthCycle must be positive" }
        require(maxMissedCycles > 0) { "maxMissedCycles must be positive" }
    }

    /** Liveness check right after connecting: does the DME answer at all? */
    suspend fun isDmeResponding(): Boolean = client.request(Ms43Requests.identRequest) is Ds2Response.Ok

    /** Emits a merged snapshot after every cycle; throws [DmeSilentException] when the DME stops answering. */
    fun snapshots(): Flow<LiveSnapshot> = flow {
        var readings = LiveSnapshot.EMPTY.readings
        var cycle = 0
        var missed = 0
        while (true) {
            val blocks = if (cycle % vanosEveryNthCycle == 0) StatusBlock.entries else listOf(StatusBlock.MAIN)
            var mainAnswered = false
            for (block in blocks) {
                val response = client.request(block.request)
                if (response is Ds2Response.Ok) {
                    readings = readings + Ms43Decoder.decode(block, response.frame)
                    if (block == StatusBlock.MAIN) mainAnswered = true
                }
            }
            missed = if (mainAnswered) 0 else missed + 1
            if (missed >= maxMissedCycles) throw DmeSilentException()
            emit(LiveSnapshot(readings, elapsedMillis()))
            cycle++
        }
    }
}

class DmeSilentException : IOException("DME stopped answering")
