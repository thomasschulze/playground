package com.e39dash.app.core.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp

/** Semantic emphasis of a [DashCard]. Warning and alarm are reserved for gauge thresholds. */
enum class CardEmphasis {
    NONE,

    /** Needs attention without being a threshold, e.g. a failed connection. */
    NOTICE,
    WARNING,
    ALARM,
}

/** Card on surface 1 with a hairline border; [emphasis] picks the border token. */
@Composable
fun DashCard(
    modifier: Modifier = Modifier,
    emphasis: CardEmphasis = CardEmphasis.NONE,
    contentPadding: PaddingValues = PaddingValues(DashSpacing.Medium),
    content: @Composable ColumnScope.() -> Unit,
) {
    val borderColor = when (emphasis) {
        CardEmphasis.NONE -> DashHairline
        CardEmphasis.NOTICE -> DashHairlineStrong
        CardEmphasis.WARNING -> DashWarning
        CardEmphasis.ALARM -> DashAlarm
    }
    Column(
        modifier = modifier
            .background(DashSurface1, DashShapes.Card)
            .border(1.dp, borderColor, DashShapes.Card)
            .padding(contentPadding),
        verticalArrangement = Arrangement.spacedBy(DashSpacing.Small),
        content = content,
    )
}

/** The one lavender action on a screen. */
@Composable
fun DashPrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    Button(
        onClick = onClick,
        modifier = modifier.defaultMinSize(minHeight = DashSpacing.TouchTarget),
        enabled = enabled,
        shape = DashShapes.Control,
        contentPadding = ButtonPadding,
    ) {
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

/** Charcoal button with a hairline border for secondary actions. */
@Composable
fun DashSecondaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    OutlinedButton(
        onClick = onClick,
        modifier = modifier.defaultMinSize(minHeight = DashSpacing.TouchTarget),
        enabled = enabled,
        shape = DashShapes.Control,
        border = BorderStroke(1.dp, DashHairline),
        colors = ButtonDefaults.outlinedButtonColors(containerColor = DashSurface1, contentColor = DashInk),
        contentPadding = ButtonPadding,
    ) {
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

/**
 * Pill toggle over typed [options]: the selected option lifts onto surface 2
 * (DESIGN.md tab spec). Callers pass e.g. `Enum.entries` and an exhaustive [label].
 */
@Composable
fun <T> DashPillToggle(
    options: List<T>,
    selected: T,
    onSelect: (T) -> Unit,
    label: @Composable (T) -> String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    Row(
        modifier = modifier
            .border(1.dp, DashHairline, DashShapes.Pill)
            .padding(DashSpacing.Tight)
            .alpha(if (enabled) 1f else DISABLED_ALPHA)
            .selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(DashSpacing.Tight),
    ) {
        options.forEach { option ->
            val isSelected = option == selected
            Box(
                modifier = Modifier
                    .defaultMinSize(minHeight = 36.dp)
                    .background(if (isSelected) DashSurface2 else Color.Transparent, DashShapes.Pill)
                    .selectable(selected = isSelected, enabled = enabled, role = Role.Tab, onClick = {
                        onSelect(option)
                    })
                    .padding(horizontal = 14.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = label(option),
                    style = MaterialTheme.typography.labelLarge,
                    color = if (isSelected) DashInk else DashInkSubtle,
                )
            }
        }
    }
}

/** Meaning of a [DashStatusBadge]; the dot colour follows from it. */
enum class BadgeTone {
    NEUTRAL,

    /** Live data is flowing. */
    LIVE,

    /** Waiting for something, e.g. the first answer. */
    PENDING,
}

/** Small status pill with a coloured dot. */
@Composable
fun DashStatusBadge(text: String, tone: BadgeTone, modifier: Modifier = Modifier) {
    val dotColor = when (tone) {
        BadgeTone.NEUTRAL -> DashInkTertiary
        BadgeTone.LIVE -> DashSuccess
        BadgeTone.PENDING -> DashInkSubtle
    }
    Row(
        modifier = modifier
            .background(DashSurface2, DashShapes.Pill)
            .padding(horizontal = DashSpacing.Small, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(Modifier.size(6.dp).background(dotColor, DashShapes.Dot))
        Text(text, style = MaterialTheme.typography.bodySmall, color = DashInkMuted)
    }
}

/** Small section label with Linear's slight positive tracking. */
@Composable
fun DashEyebrow(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier = modifier, style = MaterialTheme.typography.labelMedium, color = DashInkSubtle)
}

private val ButtonPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp)
private const val DISABLED_ALPHA = 0.5f
