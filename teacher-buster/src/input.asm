; ---------------------------------------------------------------------------
;  input: joystick port 1 + port 2, keyboard (WASD/cursors + SPACE)
;  result bits in joy: UP DOWN LEFT RIGHT FIRE
; ---------------------------------------------------------------------------
read_input:
        lda joy
        sta joyprev
!ifdef TEST {
        ; scripted input for automated tests: (frames, bits) pairs
        lda ts_cnt
        bne .have
        lda ts_ptr
        ora ts_ptr+1
        bne +
        lda #<test_script
        sta ts_ptr
        lda #>test_script
        sta ts_ptr+1
+       ldy #0
        lda (ts_ptr),y
        beq .end
        sta ts_cnt
        iny
        lda (ts_ptr),y
        sta ts_bits
        clc
        lda ts_ptr
        adc #2
        sta ts_ptr
        bcc .have
        inc ts_ptr+1
        jmp .have
.end:   lda #0
        sta ts_bits
        lda #1
        sta ts_cnt
.have:  dec ts_cnt
        lda ts_bits
        sta joy
        lda joyprev
        eor #$ff
        and joy
        sta joynew
        rts
}
        ; joysticks (all keyboard rows deselected)
        lda #$ff
        sta CIA1_PRA
        lda CIA1_PRA
        eor #$ff
        and #$1f
        sta t0
        lda CIA1_PRB
        eor #$ff
        and #$1f
        ora t0
        sta t0
        ; keyboard: row 0 (RETURN, cursor keys)
        lda #$fe
        sta CIA1_PRA
        lda CIA1_PRB
        sta t1
        ; row 1 (W, A, S, Z, left shift)
        lda #$fd
        sta CIA1_PRA
        lda CIA1_PRB
        sta t2
        ; row 2 (D)
        lda #$fb
        sta CIA1_PRA
        lda CIA1_PRB
        sta t3
        ; row 6 (right shift)
        lda #$bf
        sta CIA1_PRA
        lda CIA1_PRB
        sta t4
        ; row 5 (P)
        lda #$df
        sta CIA1_PRA
        lda CIA1_PRB
        sta t7
        ; row 7 (space)
        lda #$7f
        sta CIA1_PRA
        lda CIA1_PRB
        sta t5
        lda #$ff
        sta CIA1_PRA
        ; shift state -> t6 (bit set = shifted)
        lda #0
        sta t6
        lda t2
        and #$80
        bne +
        inc t6
+       lda t4
        and #$10
        bne +
        inc t6
+
        ; P (row5 bit1) = pause
        lda t7
        and #$02
        bne +
        lda t0
        ora #JOY_PAUSE
        sta t0
+       ; W (row1 bit1) = up
        lda t2
        and #$02
        bne +
        lda t0
        ora #JOY_UP
        sta t0
+       ; S (row1 bit5) = down
        lda t2
        and #$20
        bne +
        lda t0
        ora #JOY_DOWN
        sta t0
+       ; A (row1 bit2) = left
        lda t2
        and #$04
        bne +
        lda t0
        ora #JOY_LEFT
        sta t0
+       ; D (row2 bit2) = right
        lda t3
        and #$04
        bne +
        lda t0
        ora #JOY_RIGHT
        sta t0
+       ; Z (row1 bit4) = fire, SPACE (row7 bit4) = fire, RETURN (row0 bit1) = fire
        lda t2
        and #$10
        beq .fire
        lda t5
        and #$10
        beq .fire
        lda t1
        and #$02
        bne +
.fire:  lda t0
        ora #JOY_FIRE
        sta t0
+       ; cursor left/right (row0 bit2): right unshifted, left shifted
        lda t1
        and #$04
        bne +
        lda t6
        bne .cl
        lda t0
        ora #JOY_RIGHT
        sta t0
        jmp +
.cl:    lda t0
        ora #JOY_LEFT
        sta t0
+       ; cursor up/down (row0 bit7): down unshifted, up shifted
        lda t1
        and #$80
        bne +
        lda t6
        bne .cu
        lda t0
        ora #JOY_DOWN
        sta t0
        jmp +
.cu:    lda t0
        ora #JOY_UP
        sta t0
+       lda t0
        sta joy
        ; newly pressed = joy & ~joyprev
        lda joyprev
        eor #$ff
        and joy
        sta joynew
        rts
