; ---------------------------------------------------------------------------
;  paper balls: simple ballistic projectiles
; ---------------------------------------------------------------------------
spawn_shot:
        ldy #2
-       lda s_act,y
        beq .found
        dey
        bpl -
        rts
.found: sty tmp_y
        lda #1
        sta s_act,y
        ; start position: in front of the pupil, chest height
        lda e_face
        bne .left
        clc
        lda e_cxl
        adc #8
        sta t0
        lda e_cxh
        adc #0
        sta t1
        lda #60
        sta t2
        jmp .pos
.left:  sec
        lda e_cxl
        sbc #8
        sta t0
        lda e_cxh
        sbc #0
        sta t1
        lda #(256-60)
        sta t2
.pos:   ; x * 16
        asl t0
        rol t1
        asl t0
        rol t1
        asl t0
        rol t1
        asl t0
        rol t1
        lda t0
        sta s_xl,y
        lda t1
        sta s_xh,y
        ; y = cy - 12, * 16
        lda e_cy
        sec
        sbc #12
        sta t0
        lda #0
        sta t1
        asl t0
        rol t1
        asl t0
        rol t1
        asl t0
        rol t1
        asl t0
        rol t1
        lda t0
        sta s_yl,y
        lda t1
        sta s_yh,y
        ; velocity: 60 px/16 plus half of the pupil's speed
        lda e_vx
        cmp #$80
        ror
        clc
        adc t2
        sta s_vx,y
        lda #(256-10)
        sta s_vy,y
        lda #12
        sta shotcool
        lda #14
        sta throwtimer
        dec ammo
        lda #1
        sta hud_dirty
        lda #(SFX_THROW+1)
        sta sfx_req
        rts

update_shots:
        ldy #2
.next:  lda s_act,y
        bne +
        jmp .skip
+       sty tmp_y
        ; x += vx
        ldx #0
        lda s_vx,y
        bpl +
        ldx #$ff
+       clc
        adc s_xl,y
        sta s_xl,y
        txa
        adc s_xh,y
        sta s_xh,y
        ; y += vy
        ldx #0
        lda s_vy,y
        bpl +
        ldx #$ff
+       clc
        adc s_yl,y
        sta s_yl,y
        txa
        adc s_yh,y
        sta s_yh,y
        ; gravity
        lda s_vy,y
        clc
        adc #SHOT_GRAV
        bmi .stv
        cmp #100
        bcs +
.stv:   sta s_vy,y
+       ; pixel position -> t1:t0 (x), t2 (y)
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
        sta t2
        ; off screen?
        lda t1
        cmp #2
        bcs .kill
        lda s_yh,y
        cmp #$0e
        bcs .kill
        ; solid tile?
        lda t0
        lsr
        lsr
        lsr
        ldx t1
        beq +
        ora #$20
+       sta t4
        lda t2
        lsr
        lsr
        lsr
        tay
        lda t4
        jsr tileat
        and #F_SOLID
        bne .killr
        ; hit a teacher?
        ldx #1
        jsr .hit
        ldx #2
        jsr .hit
        jmp .skip2
.killr: ldy tmp_y
.kill:  ldy tmp_y
        lda #0
        sta s_act,y
.skip2: ldy tmp_y
.skip:  dey
        bmi +
        jmp .next
+       rts

; shot in t1:t0 / t2 versus teacher X
.hit:   lda t_act,x
        cmp #1
        bne .hout
        lda t0
        sec
        sbc e_cxl,x
        sta t3
        lda t1
        sbc e_cxh,x
        sta t4
        bpl .p
        sec
        lda #0
        sbc t3
        sta t3
        lda #0
        sbc t4
        sta t4
.p:     lda t4
        bne .hout
        lda t3
        cmp #11
        bcs .hout
        lda e_cy,x              ; vertical: ty-21 <= sy <= ty
        sec
        sbc t2
        bcc .hout
        cmp #22
        bcs .hout
        ldy tmp_y               ; hit!
        lda #0
        sta s_act,y
        pla                     ; unwind to .skip2 (don't test the other teacher)
        pla
        jsr teacher_hit
        jmp .skip2
.hout:  rts
