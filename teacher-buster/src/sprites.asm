; ---------------------------------------------------------------------------
;  build the sprite shadow registers from game state
;  hw sprites: 0 pupil, 1-2 teachers, 3-5 paper balls, 6-7 effects
; ---------------------------------------------------------------------------
msbmask: !byte 1,2,4,8,16,32,64,128

; t1:t0 = hardware x, A = hardware y, Y = sprite number  (X preserved)
spr_pos:
        sta spr_y,y
        lda t0
        sta spr_xl,y
        lda t1
        beq .clr
        lda spr_msb
        ora msbmask,y
        sta spr_msb
        rts
.clr:   lda msbmask,y
        eor #$ff
        and spr_msb
        sta spr_msb
        rts

; hardware x = centre + 12 of entity X -> t1:t0
ent_hwx:
        clc
        lda e_cxl,x
        adc #12
        sta t0
        lda e_cxh,x
        adc #0
        sta t1
        rts

build_sprites:
        lda #0
        sta spr_en
        ; ---------------- pupil ----------------
        ldx #0
        jsr ent_hwx
        lda e_cy
        clc
        adc #29
        ldy #0
        jsr spr_pos
        lda e_yh                ; fell out of the picture?
        cmp #$0e
        bcs .nopupil
        lda pinv                ; blink while invulnerable
        beq .showp
        lda frame
        and #2
        bne .nopupil
.showp: lda spr_en
        ora #1
        sta spr_en
.nopupil:
        jsr pupil_frame
        clc
        adc #SPR_PUPIL
        ldy e_face
        beq +
        clc
        adc #NPF
+       sta spr_ptr
        lda #2
        sta spr_col
        ; ---------------- teachers + effects ----------------
        ldx #1
        jsr .teacher
        ldx #2
        jsr .teacher
        ; ---------------- paper balls ----------------
        ldy #0
.sh:    lda s_act,y
        beq .shn
        sty tmp_y
        lda s_xl,y
        sta t0
        lda s_xh,y
        sta t1
        lsr t1
        ror t0
        lsr t1
        ror t0
        lsr t1
        ror t0
        lsr t1
        ror t0
        lda t0
        clc
        adc #12
        sta t0
        lda t1
        adc #0
        sta t1
        lda s_yl,y
        lsr
        lsr
        lsr
        lsr
        sta t2
        lda s_yh,y
        asl
        asl
        asl
        asl
        ora t2
        clc
        adc #37
        pha
        tya
        clc
        adc #3
        tay
        pla
        jsr spr_pos
        lda frame
        lsr
        lsr
        and #1
        clc
        adc #SPR_BALL
        sta spr_ptr,y
        lda #1
        sta spr_col,y
        lda msbmask,y
        ora spr_en
        sta spr_en
        ldy tmp_y
.shn:   iny
        cpy #3
        bne .sh
        rts

; teacher in X: sprite X plus effect sprite 5+X
.teacher:
        lda t_act,x
        bne +
        rts
+       jsr ent_hwx
        lda e_cy,x
        clc
        adc #29
        txa
        tay
        lda e_cy,x
        clc
        adc #29
        jsr spr_pos             ; (Y = X = sprite number)
        lda e_yh,x
        cmp #$0e
        bcs .tnone
        lda msbmask,y
        ora spr_en
        sta spr_en
.tnone: jsr teacher_frame
        ldy e_face,x
        beq +
        clc
        adc #NTF
+       clc
        adc #SPR_TEACH
        sta spr_ptr,x
        lda tcolors-1,x
        sta spr_col,x
        ; effect above the head
        lda t_act,x
        cmp #2
        beq .nofx
        lda t_stun,x
        beq .alert
        lda frame
        lsr
        lsr
        lsr
        and #1
        clc
        adc #SPR_STARS
        sta t5
        lda #7
        sta t6
        jmp .fx
.alert: lda t_fx,x
        beq .nofx
        dec t_fx,x
        lda #SPR_ALERT
        sta t5
        lda #2
        sta t6
.fx:    lda e_cy,x
        clc
        adc #16
        pha
        txa
        clc
        adc #5
        tay
        pla
        jsr spr_pos             ; same x as the teacher (t1:t0 intact)
        lda t5
        sta spr_ptr,y
        lda t6
        sta spr_col,y
        lda msbmask,y
        ora spr_en
        sta spr_en
.nofx:  rts

tcolors: !byte 6,5

; run / jump / climb frame of the pupil -> A
pupil_frame:
        lda pdead
        beq +
        lda #10
        rts
+       lda e_st
        cmp #1
        bne .free
        lda e_cy                ; climbing: alternate every 4 px
        lsr
        lsr
        and #1
        clc
        adc #7
        rts
.free:  lda e_gnd
        beq .air
        lda throwtimer
        beq +
        lda #9
        rts
+       lda e_vx
        bne .run
        lda #0
        rts
.run:   lda e_anim
        lsr
        lsr
        lsr
        lsr
        and #3
        clc
        adc #1
        rts
.air:   lda throwtimer
        beq +
        lda #9
        rts
+       lda e_vy
        bmi +
        lda #6
        rts
+       lda #5
        rts

; frame of teacher X -> A
teacher_frame:
        lda t_act,x
        cmp #2
        beq .stun
        lda t_stun,x
        bne .stun
        lda e_st,x
        cmp #1
        bne +
        lda e_cy,x
        lsr
        lsr
        and #1
        clc
        adc #9
        rts
+       lda e_vx,x
        bne +
        lda #0
        rts
+       lda e_anim,x
        lsr
        lsr
        lsr
        lsr
        and #3
        clc
        adc #1
        ldy t_mode,x
        cpy #TM_CHASE
        bne +
        clc
        adc #4
+       rts
.stun:  lda #11
        rts

hide_sprites:
        lda #0
        sta spr_en
        sta spr_msb
        rts
