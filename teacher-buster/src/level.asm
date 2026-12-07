; ---------------------------------------------------------------------------
;  level loading
; ---------------------------------------------------------------------------
; A = level index: palette, screen and colour RAM
load_level:
        tax
        lda lv_bg,x
        sta cfg_bg
        lda lv_c1,x
        sta cfg_c1
        lda lv_c2,x
        sta cfg_c2
        lda lv_scr_lo,x
        sta ptr
        lda lv_scr_hi,x
        sta ptr+1
        lda #<SCREEN
        sta ptr2
        lda #>SCREEN
        sta ptr2+1
        ldx #3
.pg:    ldy #0
-       lda (ptr),y
        sta (ptr2),y
        iny
        bne -
        inc ptr+1
        inc ptr2+1
        dex
        bne .pg
        ldy #0
-       lda (ptr),y
        sta (ptr2),y
        iny
        cpy #232
        bne -
        ; colour RAM from the char colour table
        ldx #0
-       ldy SCREEN,x
        lda charcolor,y
        sta COLORRAM,x
        ldy SCREEN+$100,x
        lda charcolor,y
        sta COLORRAM+$100,x
        ldy SCREEN+$200,x
        lda charcolor,y
        sta COLORRAM+$200,x
        ldy SCREEN+$2e8,x
        lda charcolor,y
        sta COLORRAM+$2e8,x
        inx
        bne -
        rts

; place entity X at tile column A on floor Y; zero its motion
ent_spawn:
        sta t4
        lda floor_y16_lo,y
        sta e_yl,x
        lda floor_y16_hi,y
        sta e_yh,x
        lda t4
        lsr
        sta e_xh,x
        lda #0
        ror
        ora #64
        sta e_xl,x
        lda #0
        sta e_vx,x
        sta e_vy,x
        sta e_st,x
        sta e_coy,x
        sta e_jbuf,x
        sta e_inp,x
        sta e_jreq,x
        sta e_anim,x
        lda #1
        sta e_gnd,x
        jmp ent_calc_pix

floor_y16_lo: !byte <(FLOOR0*16), <(FLOOR1*16), <(FLOOR2*16)
floor_y16_hi: !byte >(FLOOR0*16), >(FLOOR1*16), >(FLOOR2*16)

; pixel y -> floor number (0..2): nearest floor line at or below
; in: A = y  out: A = floor
floor_of:
        cmp #81
        bcc .f0
        cmp #137
        bcc .f1
        lda #2
        rts
.f0:    lda #0
        rts
.f1:    lda #1
        rts
