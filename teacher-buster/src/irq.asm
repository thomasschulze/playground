; ---------------------------------------------------------------------------
;  raster interrupt: 4 phases per frame
;   0 @line 10 : HUD colours, copy sprite shadow regs, music, frame counter
;   1 @line 67 : playfield background
;   2 @line 134: banner band on  (only when box_on)
;   3 @line 166: banner band off
; ---------------------------------------------------------------------------
irq_handler:
        pha
        txa
        pha
        tya
        pha
        lda #$01
        sta VIC_IRQFLAG
        lda irq_phase
        beq .p0
        cmp #1
        beq .p1
        cmp #2
        beq .p2
.p3:    lda cfg_bg
        sta VIC_BG0
        lda #0
        sta irq_phase
        lda #10
        sta VIC_RASTER
        jmp .out
.p2:    lda #0
        sta VIC_BG0
        lda #3
        sta irq_phase
        lda #166
        sta VIC_RASTER
        jmp .out
.p1:    lda cfg_bg              ; (first raster line of row 2: the ceiling tile only
        sta VIC_BG0             ;  uses colours %01/%10, so the late switch is invisible)
        lda box_on
        beq .p1off
        lda #2
        sta irq_phase
        lda #134
        sta VIC_RASTER
        jmp .out
.p1off: lda #0
        sta irq_phase
        lda #10
        sta VIC_RASTER
        jmp .out
.p0:    lda #0
        sta VIC_BG0
        lda cfg_c1
        sta VIC_BG1
        lda cfg_c2
        sta VIC_BG2
        jsr spr_update_hw
        jsr music_tick
        inc frame
        lda #1
        sta irq_phase
        lda #67
        sta VIC_RASTER
.out:   pla
        tay
        pla
        tax
        pla
        rti

; copy shadow sprite registers to the VIC
spr_update_hw:
        ldx #0
        ldy #0
-       lda spr_xl,x
        sta SPR_X0,y
        lda spr_y,x
        sta SPR_X0+1,y
        iny
        iny
        lda spr_ptr,x
        sta SCREEN+$3f8,x
        lda spr_col,x
        sta VIC_SCOL,x
        inx
        cpx #8
        bne -
        lda spr_msb
        sta SPR_MSB
        lda spr_en
        sta VIC_SPREN
        rts
