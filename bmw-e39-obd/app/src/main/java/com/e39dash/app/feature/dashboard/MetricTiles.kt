package com.e39dash.app.feature.dashboard

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import com.e39dash.app.R
import com.e39dash.app.core.ui.CardEmphasis
import com.e39dash.app.core.ui.DashAlarm
import com.e39dash.app.core.ui.DashCard
import com.e39dash.app.core.ui.DashEyebrow
import com.e39dash.app.core.ui.DashInk
import com.e39dash.app.core.ui.DashInkSubtle
import com.e39dash.app.core.ui.DashInkTertiary
import com.e39dash.app.core.ui.DashPreviewSurface
import com.e39dash.app.core.ui.DashSecure
import com.e39dash.app.core.ui.DashSpacing
import com.e39dash.app.core.ui.DashWarning
import com.e39dash.app.core.ui.PreviewDashComponents
import com.e39dash.app.domain.GaugeLevel
import com.e39dash.app.domain.Verification

/**
 * One live value. Threshold levels colour the number and the border; a
 * [Verification.SGBD_ONLY] channel says "ungeprüft". `null` = no reading yet.
 */
@Composable
fun MetricTile(
    label: String,
    value: String,
    unit: String,
    verification: Verification?,
    modifier: Modifier = Modifier,
    level: GaugeLevel = GaugeLevel.NORMAL,
) {
    val accent = level.accentColor()
    DashCard(modifier = modifier, emphasis = level.emphasis()) {
        TileHeader(label = label, verification = verification)
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(DashSpacing.Tight)) {
            Text(value, style = MaterialTheme.typography.displayMedium, color = accent, maxLines = 1)
            Text(unit, style = MaterialTheme.typography.bodyMedium, color = DashInkSubtle, maxLines = 1)
        }
        if (level != GaugeLevel.NORMAL) {
            Text(stringResource(level.labelRes()), style = MaterialTheme.typography.bodySmall, color = accent)
        }
    }
}

/** Actual versus target, e.g. a VANOS camshaft position. [verification] is the weaker of the two readings. */
@Composable
fun ActualVsTargetTile(
    label: String,
    actual: String,
    target: String,
    unit: String,
    verification: Verification?,
    modifier: Modifier = Modifier,
) {
    DashCard(modifier = modifier) {
        TileHeader(label = label, verification = verification)
        Text(
            stringResource(R.string.tile_actual_fmt, actual, unit),
            style = MaterialTheme.typography.headlineMedium,
            color = DashInk,
            maxLines = 1,
        )
        Text(
            stringResource(R.string.tile_target_fmt, target, unit),
            style = MaterialTheme.typography.bodyMedium,
            color = DashInkSubtle,
            maxLines = 1,
        )
    }
}

@Composable
private fun TileHeader(label: String, verification: Verification?) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(DashSpacing.Small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        DashEyebrow(text = label, modifier = Modifier.weight(1f, fill = false))
        if (verification == Verification.SGBD_ONLY) {
            Text(
                stringResource(R.string.tile_unverified),
                style = MaterialTheme.typography.labelSmall,
                color = DashInkTertiary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

private fun GaugeLevel.accentColor(): Color = when (this) {
    GaugeLevel.COLD -> DashSecure
    GaugeLevel.NORMAL -> DashInk
    GaugeLevel.WARNING -> DashWarning
    GaugeLevel.ALARM -> DashAlarm
}

private fun GaugeLevel.emphasis(): CardEmphasis = when (this) {
    GaugeLevel.COLD, GaugeLevel.NORMAL -> CardEmphasis.NONE
    GaugeLevel.WARNING -> CardEmphasis.WARNING
    GaugeLevel.ALARM -> CardEmphasis.ALARM
}

@StringRes
private fun GaugeLevel.labelRes(): Int = when (this) {
    GaugeLevel.COLD -> R.string.level_cold
    GaugeLevel.NORMAL -> R.string.level_normal
    GaugeLevel.WARNING -> R.string.level_warning
    GaugeLevel.ALARM -> R.string.level_alarm
}

@PreviewDashComponents
@Composable
private fun MetricTilePreview() {
    val checked = Verification.CROSS_CHECKED
    DashPreviewSurface {
        MetricTile(label = "Kühlmittel", value = "92", unit = "°C", verification = checked)
        MetricTile(label = "Kühlmittel", value = "48", unit = "°C", verification = checked, level = GaugeLevel.COLD)
        MetricTile(label = "Batterie", value = "12,1", unit = "V", verification = checked, level = GaugeLevel.ALARM)
        MetricTile(label = "Geschwindigkeit", value = "0", unit = "km/h", verification = Verification.SGBD_ONLY)
        ActualVsTargetTile(
            label = "VANOS Einlass",
            actual = "118,5",
            target = "119,3",
            unit = "°KW",
            verification = Verification.SGBD_ONLY,
        )
    }
}
