package com.e39dash.app.feature.dashboard

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.e39dash.app.R
import com.e39dash.app.core.ui.DashInk
import com.e39dash.app.core.ui.DashInkSubtle
import com.e39dash.app.core.ui.DashPillToggle
import com.e39dash.app.core.ui.DashPreviewSurface
import com.e39dash.app.core.ui.DashSecondaryButton
import com.e39dash.app.core.ui.DashSpacing
import com.e39dash.app.core.ui.DashStatusBadge
import com.e39dash.app.core.ui.DashSuccess
import com.e39dash.app.core.ui.DashWarning
import com.e39dash.app.core.ui.PreviewDashComponents
import com.e39dash.app.domain.ChannelReading
import com.e39dash.app.domain.DashChannel
import com.e39dash.app.domain.LiveSnapshot
import com.e39dash.app.domain.Verification
import com.e39dash.app.domain.WarningRules
import java.util.Locale

/** The two dashboard pages. */
enum class DashboardPage(val channels: List<DashboardItem>) {
    DRIVE(
        listOf(
            DashboardItem.Single(DashChannel.COOLANT_TEMP),
            DashboardItem.Single(DashChannel.OIL_TEMP),
            DashboardItem.Single(DashChannel.BATTERY_VOLTAGE),
            DashboardItem.Single(DashChannel.RPM),
            DashboardItem.Single(DashChannel.VEHICLE_SPEED),
            DashboardItem.Single(DashChannel.INTAKE_AIR_TEMP),
            DashboardItem.Single(DashChannel.ENGINE_LOAD),
        ),
    ),
    ENGINE(
        listOf(
            DashboardItem.Target(DashChannel.VANOS_INTAKE_ACTUAL, DashChannel.VANOS_INTAKE_TARGET),
            DashboardItem.Target(DashChannel.VANOS_EXHAUST_ACTUAL, DashChannel.VANOS_EXHAUST_TARGET),
            DashboardItem.Single(DashChannel.LAMBDA_INTEGRATOR_1),
            DashboardItem.Single(DashChannel.LAMBDA_INTEGRATOR_2),
            DashboardItem.Single(DashChannel.IDLE_INTEGRATOR),
            DashboardItem.Single(DashChannel.IDLE_ACTUATOR),
            DashboardItem.Single(DashChannel.AIR_MASS),
            DashboardItem.Single(DashChannel.THROTTLE),
            DashboardItem.Single(DashChannel.PEDAL),
            DashboardItem.Single(DashChannel.IGNITION_ANGLE),
            DashboardItem.Single(DashChannel.INJECTION_TIME),
            DashboardItem.Single(DashChannel.KNOCK_SIGNAL_2),
            DashboardItem.Single(DashChannel.KNOCK_SIGNAL_5),
            DashboardItem.Single(DashChannel.RADIATOR_OUTLET_TEMP),
            DashboardItem.Single(DashChannel.FAN_DUTY),
        ),
    ),
}

sealed interface DashboardItem {
    data class Single(val channel: DashChannel) : DashboardItem

    data class Target(val actual: DashChannel, val target: DashChannel) : DashboardItem
}

/**
 * Live values of the MS43. Gets the snapshot and callbacks only; the dashboard
 * keeps the screen on, because it is meant to be watched while driving.
 */
@Composable
fun DashboardScreen(snapshot: LiveSnapshot, isDemo: Boolean, onDisconnect: () -> Unit, modifier: Modifier = Modifier) {
    var page by rememberSaveable { mutableStateOf(DashboardPage.DRIVE) }
    val view = LocalView.current
    DisposableEffect(view) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }
    val locale: Locale = LocalConfiguration.current.locales[0]

    Column(modifier = modifier.fillMaxSize().safeDrawingPadding()) {
        DashboardHeader(
            isDemo = isDemo,
            hasData = snapshot.readings.isNotEmpty(),
            onDisconnect = onDisconnect,
            modifier = Modifier.padding(DashSpacing.Medium),
        )
        DashPillToggle(
            labels = listOf(stringResource(R.string.page_drive), stringResource(R.string.page_engine)),
            selectedIndex = page.ordinal,
            onSelect = { page = DashboardPage.entries[it] },
            modifier = Modifier.padding(horizontal = DashSpacing.Medium),
        )
        LazyVerticalGrid(
            columns = GridCells.Adaptive(minSize = 156.dp),
            contentPadding = PaddingValues(DashSpacing.Medium),
            horizontalArrangement = Arrangement.spacedBy(DashSpacing.Small),
            verticalArrangement = Arrangement.spacedBy(DashSpacing.Small),
        ) {
            items(page.channels) { item -> DashboardItemTile(item, snapshot, locale) }
            if (page == DashboardPage.ENGINE) {
                item(span = { GridItemSpan(maxLineSpan) }) {
                    Text(
                        stringResource(R.string.dashboard_unverified_note),
                        style = MaterialTheme.typography.bodySmall,
                        color = DashInkSubtle,
                    )
                }
            }
        }
    }
}

@Composable
private fun DashboardHeader(
    isDemo: Boolean,
    hasData: Boolean,
    onDisconnect: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(DashSpacing.Tight)) {
            Text(stringResource(R.string.app_name), style = MaterialTheme.typography.headlineMedium, color = DashInk)
            val (status, dot) = when {
                !hasData -> stringResource(R.string.status_waiting) to DashWarning
                isDemo -> stringResource(R.string.status_demo) to DashWarning
                else -> stringResource(R.string.status_live) to DashSuccess
            }
            DashStatusBadge(text = status, dotColor = dot)
        }
        DashSecondaryButton(text = stringResource(R.string.disconnect), onClick = onDisconnect)
    }
}

@Composable
private fun DashboardItemTile(
    item: DashboardItem,
    snapshot: LiveSnapshot,
    locale: Locale,
    modifier: Modifier = Modifier,
) {
    when (item) {
        is DashboardItem.Single -> {
            val presentation = item.channel.presentation()
            val reading = snapshot[item.channel]
            MetricTile(
                label = stringResource(presentation.label),
                value = formatReading(reading?.value, presentation.decimals, locale),
                unit = stringResource(presentation.unit),
                modifier = modifier,
                level = WarningRules.levelOf(item.channel, snapshot),
                isUnverified = reading?.verification == Verification.SGBD_ONLY,
            )
        }

        is DashboardItem.Target -> {
            val presentation = item.actual.presentation()
            val actual = snapshot[item.actual]
            val target = snapshot[item.target]
            TargetTile(
                label = stringResource(presentation.label),
                actual = formatReading(actual?.value, presentation.decimals, locale),
                target = formatReading(target?.value, presentation.decimals, locale),
                unit = stringResource(presentation.unit),
                modifier = modifier,
                isUnverified = target?.verification == Verification.SGBD_ONLY,
            )
        }
    }
}

@PreviewDashComponents
@Composable
private fun DashboardScreenPreview() {
    val readings = mapOf(
        DashChannel.COOLANT_TEMP to ChannelReading(92.3, Verification.CROSS_CHECKED),
        DashChannel.OIL_TEMP to ChannelReading(96.1, Verification.CROSS_CHECKED),
        DashChannel.BATTERY_VOLTAGE to ChannelReading(13.6, Verification.CROSS_CHECKED),
        DashChannel.RPM to ChannelReading(707.0, Verification.CROSS_CHECKED),
        DashChannel.VEHICLE_SPEED to ChannelReading(0.0, Verification.SGBD_ONLY),
    )
    DashPreviewSurface {
        DashboardScreen(snapshot = LiveSnapshot(readings, 0L), isDemo = true, onDisconnect = {})
    }
}
