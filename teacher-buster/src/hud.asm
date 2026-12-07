; ---------------------------------------------------------------------------
;  HUD (rows 0-1, drawn on a black band) and banner messages (rows 10-14)
; ---------------------------------------------------------------------------
hud_init:
        ; clear both rows
        ldx #79
        lda #0
-       sta SCREEN,x
        dex
        bpl -
        lda #<str_score
        sta ptr
        lda #>str_score
        sta ptr+1
        ldx #1
        ldy #0
        lda #7
        jsr print_str
        lda #<str_hi
        sta ptr
        lda #>str_hi
        sta ptr+1
        ldx #16
        ldy #0
        lda #7
        jsr print_str
        lda #<str_level
        sta ptr
        lda #>str_level
        sta ptr+1
        ldx #31
        ldy #0
        lda #7
        jsr print_str
        lda #<str_lives
        sta ptr
        lda #>str_lives
        sta ptr+1
        ldx #1
        ldy #1
        lda #7
        jsr print_str
        lda #<str_busted
        sta ptr
        lda #>str_busted
        sta ptr+1
        ldx #14
        ldy #1
        lda #7
        jsr print_str
        lda #<str_paper
        sta ptr
        lda #>str_paper
        sta ptr+1
        ldx #32
        ldy #1
        lda #7
        jsr print_str
        lda #1
        sta hud_dirty
        ; fall through

hud_update:
        lda hud_dirty
        bne +
        rts
+
        lda #0
        sta hud_dirty
        lda #1
        sta txtcol
        ldx #7
        ldy #0
        jsr set_cursor
        ldx #score+2
        jsr print_bcd3
        lda #1
        sta txtcol
        ldx #19
        ldy #0
        jsr set_cursor
        ldx #hiscore+2
        jsr print_bcd3
        lda #1
        sta txtcol
        ldx #37
        ldy #0
        jsr set_cursor
        lda level
        clc
        adc #1
        jsr put_digit
        ; lives as hearts
        ldx #7
        ldy #1
        jsr set_cursor
        lda #2
        sta txtcol
        ldx #0
-       cpx lives
        bcs +
        lda #CH_HEART
        jmp ++
+       lda #0
++      stx t6
        jsr putc
        ldx t6
        inx
        cpx #5
        bne -
        ; bust meter
        ldx #21
        ldy #1
        jsr set_cursor
        ldx #0
.bar:   cpx hits_total
        bcs .barblank
        lda hits_total
        sec
        sbc hits_left           ; hits landed so far
        sta t5
        cpx t5
        bcs .empty
        lda #5
        sta txtcol
        lda #CH_BARFULL
        jmp .bp
.empty: lda #6
        sta txtcol
        lda #CH_BAREMPTY
        jmp .bp
.barblank:
        lda #0
.bp:    stx t6
        jsr putc
        ldx t6
        inx
        cpx #10
        bne .bar
        ; paper
        lda #3
        sta txtcol
        ldx #38
        ldy #1
        jsr set_cursor
        lda ammo
        jsr put_digit
.out:   rts

; ---------------------------------------------------------------------------
;  banner: black band over rows 10-14 with two text lines
;  in: ptr = line 1 (row 12), ptr3 = line 2 (row 13)
; ---------------------------------------------------------------------------
banner_show:
        lda ptr
        sta t2
        lda ptr+1
        sta t3
        ; save the covered rows
        ldx #0
-       lda SCREEN+400,x
        sta SAVE_SCR,x
        lda COLORRAM+400,x
        sta SAVE_COL,x
        inx
        cpx #200
        bne -
        ; band
        ldx #0
-       lda #CH_BLOCK
        sta SCREEN+400,x        ; row 10
        sta SCREEN+560,x        ; row 14
        lda #0
        sta COLORRAM+400,x
        sta COLORRAM+560,x
        lda #0
        sta SCREEN+440,x        ; rows 11..13
        sta SCREEN+480,x
        sta SCREEN+520,x
        lda #1
        sta COLORRAM+440,x
        sta COLORRAM+480,x
        sta COLORRAM+520,x
        inx
        cpx #40
        bne -
        lda t2
        sta ptr
        lda t3
        sta ptr+1
        ldy #12
        lda #7
        jsr print_center
        lda ptr3
        sta ptr
        lda ptr3+1
        sta ptr+1
        ldy #13
        lda #1
        jsr print_center
        lda #1
        sta box_on
        rts

banner_hide:
        lda #0
        sta box_on
        ldx #0
-       lda SAVE_SCR,x
        sta SCREEN+400,x
        lda SAVE_COL,x
        sta COLORRAM+400,x
        inx
        cpx #200
        bne -
        rts
