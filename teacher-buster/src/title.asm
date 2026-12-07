; ---------------------------------------------------------------------------
;  title screen
; ---------------------------------------------------------------------------
; in: ptr = chars, X = column, Y = row, A = count
draw_chars:
        sta t5
        jsr set_cursor
        ldy #0
-       sty t6
        lda (ptr),y
        tax
        lda charcolor,x
        sta txtcol
        txa
        jsr putc
        ldy t6
        iny
        cpy t5
        bne -
        rts

title_init:
        jsr hide_sprites
        jsr clear_screen
        lda #0
        sta box_on
        sta cfg_bg
        lda #11
        sta cfg_c1
        lda #9
        sta cfg_c2
        lda #<logo1_top
        sta ptr
        lda #>logo1_top
        sta ptr+1
        ldx #13
        ldy #2
        lda #LOGO1_LEN
        jsr draw_chars
        lda #<logo1_bot
        sta ptr
        lda #>logo1_bot
        sta ptr+1
        ldx #13
        ldy #3
        lda #LOGO1_LEN
        jsr draw_chars
        lda #<logo2_top
        sta ptr
        lda #>logo2_top
        sta ptr+1
        ldx #14
        ldy #5
        lda #LOGO2_LEN
        jsr draw_chars
        lda #<logo2_bot
        sta ptr
        lda #>logo2_bot
        sta ptr+1
        ldx #14
        ldy #6
        lda #LOGO2_LEN
        jsr draw_chars
        ; text
        lda #<str_title1
        sta ptr
        lda #>str_title1
        sta ptr+1
        ldy #9
        lda #3
        jsr print_center
        lda #<str_help1
        sta ptr
        lda #>str_help1
        sta ptr+1
        ldy #11
        lda #1
        jsr print_center
        lda #<str_help2
        sta ptr
        lda #>str_help2
        sta ptr+1
        ldy #12
        lda #1
        jsr print_center
        lda #<str_help3
        sta ptr
        lda #>str_help3
        sta ptr+1
        ldy #13
        lda #1
        jsr print_center
        lda #<str_help4
        sta ptr
        lda #>str_help4
        sta ptr+1
        ldy #15
        lda #7
        jsr print_center
        lda #<str_fire
        sta ptr
        lda #>str_fire
        sta ptr+1
        ldy #17
        lda #7
        jsr print_center
        lda #<str_hiscore
        sta ptr
        lda #>str_hiscore
        sta ptr+1
        ldx #15
        ldy #19
        lda #5
        jsr print_str
        lda #5
        sta txtcol
        ldx #hiscore+2
        jsr print_bcd3
        lda #<str_credit
        sta ptr
        lda #>str_credit
        sta ptr+1
        ldy #24
        lda #6
        jsr print_center
        ; floor
        ldx #0
-       txa
        and #1
        beq +
        lda #CH_FLOOR_A
        jmp ++
+       lda #CH_FLOOR_B
++      sta SCREEN+23*40,x
        lda #(7|8)
        sta COLORRAM+23*40,x
        inx
        cpx #40
        bne -
        lda #0
        sta title_x
        sta title_x+1
        sta title_t
        lda #GS_TITLE
        sta gstate
        rts

st_title:
        inc title_t
        ; blink the start prompt
        lda frame
        and #$20
        beq +
        lda #7
        jmp ++
+       lda #0
++      ldx #27
-       sta COLORRAM+17*40+6,x
        dex
        bpl -
        ; running pupil, teacher in pursuit
        clc
        lda title_x
        adc #2
        sta title_x
        lda title_x+1
        adc #0
        sta title_x+1
        cmp #1
        bcc .nowrap
        lda title_x
        cmp #$b8
        bcc .nowrap
        lda #0
        sta title_x
        sta title_x+1
.nowrap:
        lda #0
        sta spr_en
        sta spr_msb
        lda title_x
        sta t0
        lda title_x+1
        sta t1
        lda #(FLOOR2+29)
        ldy #0
        jsr spr_pos
        lda frame
        lsr
        lsr
        lsr
        and #3
        clc
        adc #1
        pha
        clc
        adc #SPR_PUPIL
        sta spr_ptr
        lda #2
        sta spr_col
        lda #1
        sta spr_en
        ; teacher 60 px behind
        sec
        lda title_x
        sbc #60
        sta t0
        lda title_x+1
        sbc #0
        sta t1
        bcc .noteach            ; (not yet on screen)
        lda #(FLOOR2+29)
        ldy #1
        jsr spr_pos
        pla
        clc
        adc #(SPR_TEACH+4)
        sta spr_ptr+1
        lda #6
        sta spr_col+1
        lda spr_en
        ora #2
        sta spr_en
        jmp .go
.noteach:
        pla
.go:    lda joynew
        and #JOY_FIRE
        beq +
        lda #(SFX_MENU+1)
        sta sfx_req
        jmp new_game
+       rts
