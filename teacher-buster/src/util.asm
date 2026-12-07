; ---------------------------------------------------------------------------
;  utilities: random, screen tables, tile lookup, BCD score, text output
; ---------------------------------------------------------------------------
rnd_next:
        lda rnd
        asl
        bcc +
        eor #$1d
+       sta rnd
        rts

clear_screen:
        ldx #0
-       lda #0
        sta SCREEN,x
        sta SCREEN+$100,x
        sta SCREEN+$200,x
        sta SCREEN+$2e8,x
        lda #1
        sta COLORRAM,x
        sta COLORRAM+$100,x
        sta COLORRAM+$200,x
        sta COLORRAM+$2e8,x
        inx
        bne -
        rts

; in: A = col, Y = row   out: A = tile flags   (X preserved, Y clobbered)
tileat:
        sta t7
        lda rowlo,y
        clc
        adc t7
        sta tp
        lda rowhi,y
        adc #0
        sta tp+1
        ldy #0
        lda (tp),y
        tay
        lda charflags,y
        rts

; screen row start tables
rowlo:  !for i, 0, 24 { !byte <(SCREEN + i*40) }
rowhi:  !for i, 0, 24 { !byte >(SCREEN + i*40) }

; floor feet positions (pixel y) and 1/16 pixel words
floor_y:    !byte FLOOR0, FLOOR1, FLOOR2

; ---------------------------------------------------------------------------
;  score (BCD).  in: t1:t0 = amount (BCD, t1 = hundreds)
; ---------------------------------------------------------------------------
add_score:
        sed
        clc
        lda score
        adc t0
        sta score
        lda score+1
        adc t1
        sta score+1
        lda score+2
        adc #0
        sta score+2
        cld
        ; hiscore = max
        lda score+2
        cmp hiscore+2
        bne +
        lda score+1
        cmp hiscore+1
        bne +
        lda score
        cmp hiscore
+       bcc .nohi
        lda score
        sta hiscore
        lda score+1
        sta hiscore+1
        lda score+2
        sta hiscore+2
.nohi:  lda #1
        sta hud_dirty
        rts

; ---------------------------------------------------------------------------
;  text output.  set_cursor X=col Y=row ; txtcol = colour ; putc A=char
; ---------------------------------------------------------------------------
set_cursor:
        lda rowlo,y
        sta ptr2
        sta cptr
        lda rowhi,y
        sta ptr2+1
        clc
        adc #$90                ; $4800 -> $d800
        sta cptr+1
        stx cur
        rts

putc:
        ldy cur
        sta (ptr2),y
        lda txtcol
        sta (cptr),y
        inc cur
        rts

; print zero-terminated string at ptr.  in: X=col Y=row A=colour
print_str:
        sta txtcol
        jsr set_cursor
        ldy #0
-       lda (ptr),y
        beq +
        sty t6
        jsr putc
        ldy t6
        iny
        bne -
+       rts

; centred string. in: Y=row, A=colour, ptr=string
print_center:
        sta txtcol
        sty t5
        ldy #0
-       lda (ptr),y
        beq +
        iny
        bne -
+       sty t6                  ; length
        lda #40
        sec
        sbc t6
        lsr
        tax
        ldy t5
        lda txtcol
        jmp print_str

; print 3-byte BCD number (zp base address in X), 6 digits at cursor
print_bcd3:
        ldy #2
.l:     lda 0,x
        pha
        lsr
        lsr
        lsr
        lsr
        clc
        adc #'0'
        stx t6
        sty t7
        jsr putc
        ldx t6
        ldy t7
        pla
        and #$0f
        clc
        adc #'0'
        jsr putc
        ldx t6
        ldy t7
        dex
        dey
        bpl .l
        rts

; print a decimal digit 0..9 (A) at cursor
put_digit:
        clc
        adc #'0'
        jmp putc
