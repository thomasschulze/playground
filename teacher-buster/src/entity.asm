; ---------------------------------------------------------------------------
;  generic platformer physics for entity X (0 = player, 1..2 = teachers)
;
;  position: 16 bit, 1/16 pixel.  x = centre, y = feet (first pixel below)
;  hit box: 12 px wide (x-6 .. x+5), 20 px high
;  inputs : e_inp bits (UP DOWN LEFT RIGHT), e_jreq (jump request, buffered)
;  features: acceleration/friction, coyote time, jump buffering,
;            variable jump height, one-way platforms, ladders
; ---------------------------------------------------------------------------

; pixel position from fixed point
ent_calc_pix:
        lda e_xl,x
        sta t0
        lda e_xh,x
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
        sta e_cxl,x
        lda t1
        sta e_cxh,x
        lda e_yl,x
        lsr
        lsr
        lsr
        lsr
        sta t0
        lda e_yh,x
        asl
        asl
        asl
        asl
        ora t0
        sta e_cy,x
        rts

; tile column of (cx + signed offset in A) -> A
ent_colofs:
        ldy #0
        cmp #$80
        bcc +
        ldy #$ff
+       clc
        adc e_cxl,x
        sta t0
        tya
        adc e_cxh,x
        sta t1
        lda t0
        lsr
        lsr
        lsr
        ldy t1
        beq +
        ora #$20
+       rts

; A = n -> t1:t0 = n*128
col128:
        lsr
        sta t1
        lda #0
        ror
        sta t0
        rts

; any solid tile in column A, rows t2..t3 ?  C=1 if yes
col_solid:
        sta colt
-       lda colt
        ldy t2
        jsr tileat
        and #F_SOLID
        bne .yes
        lda t2
        cmp t3
        beq .no
        inc t2
        jmp -
.no:    clc
        rts
.yes:   sec
        rts

; rows covered by the body -> t2 (top) t3 (bottom)
ent_rows_body:
        lda e_cy,x
        sec
        sbc #BOX_TOP
        lsr
        lsr
        lsr
        sta t2
        lda e_cy,x
        sec
        sbc #1
        lsr
        lsr
        lsr
        sta t3
        rts

; ground below feet? sets e_gnd (and clears vy)
ent_check_ground:
        lda #0
        sta e_gnd,x
        lda e_yl,x
        and #$0f
        bne .out
        lda e_cy,x
        and #7
        bne .out
        lda e_cy,x
        lsr
        lsr
        lsr
        sta t5
        lda #(256-5)
        jsr ent_colofs
        ldy t5
        jsr tileat
        and #(F_SOLID|F_ONEWAY)
        bne .yes
        lda #4
        jsr ent_colofs
        ldy t5
        jsr tileat
        and #(F_SOLID|F_ONEWAY)
        beq .out
.yes:   lda #1
        sta e_gnd,x
        lda #0
        sta e_vy,x
.out:   rts

; ladder at the body? C=1 -> A = column
ent_ladder_body:
        lda #0
        jsr ent_colofs
        sta t6
        lda e_cy,x
        sec
        sbc #1
        lsr
        lsr
        lsr
        tay
        lda t6
        jsr tileat
        and #F_LADDER
        bne .yes
        lda e_cy,x
        sec
        sbc #12
        lsr
        lsr
        lsr
        tay
        lda t6
        jsr tileat
        and #F_LADDER
        bne .yes
        clc
        rts
.yes:   lda t6
        sec
        rts

; standing on a ladder top? C=1 -> A = column
ent_ladder_under:
        lda e_cy,x
        and #7
        bne .no
        lda #0
        jsr ent_colofs
        sta t6
        lda e_cy,x
        lsr
        lsr
        lsr
        tay
        lda t6
        jsr tileat
        and #F_LADDER
        beq .no
        lda t6
        sec
        rts
.no:    clc
        rts

; grab ladder in column A
ent_grab:
        lsr
        sta e_xh,x
        lda #0
        ror
        ora #64
        sta e_xl,x
        lda #1
        sta e_st,x
        lda #0
        sta e_vx,x
        sta e_vy,x
        sta e_gnd,x
        sta e_jbuf,x
        sta e_jreq,x
        rts

; ---------------------------------------------------------------------------
ent_update:
        lda e_st,x
        cmp #2
        bne +
        jmp ent_ballistic
+       cmp #1
        bne +
        jmp ent_climb
+       jsr ent_calc_pix
        jsr ent_check_ground
        ; ---- ladders ----
        lda e_inp,x
        and #JOY_UP
        beq .noup
        jsr ent_ladder_body
        bcc .noup
        jmp ent_grab
.noup:  lda e_inp,x
        and #JOY_DOWN
        beq .nodn
        lda e_gnd,x
        beq .nodn
        jsr ent_ladder_under
        bcc .nodn
        jmp ent_grab
.nodn:
        ; ---- horizontal acceleration ----
        lda e_gnd,x
        beq .airacc
        lda e_acc,x
        jmp .accset
.airacc: lda #ACC_AIR
.accset: sta t0
        lda e_inp,x
        and #JOY_RIGHT
        beq .notr
        lda #0
        sta e_face,x
        lda e_vx,x
        bpl +
        asl t0                  ; turning around: brake faster
+       clc
        lda e_vx,x
        adc t0
        bmi .r_st
        cmp e_maxv,x
        bcc .r_st
        lda e_maxv,x
.r_st:  sta e_vx,x
        jmp .hdone
.notr:  lda e_inp,x
        and #JOY_LEFT
        beq .notl
        lda #1
        sta e_face,x
        lda e_vx,x
        beq +
        bmi +
        asl t0
+       sec
        lda e_vx,x
        sbc t0
        bpl .l_st
        sta t1
        eor #$ff
        clc
        adc #1
        cmp e_maxv,x
        bcc .l_ok
        beq .l_ok
        lda e_maxv,x
        eor #$ff
        clc
        adc #1
        sta t1
.l_ok:  lda t1
.l_st:  sta e_vx,x
        jmp .hdone
.notl:  lda e_gnd,x
        beq .airf
        lda #FRIC_GND
        jmp +
.airf:  lda #FRIC_AIR
+       sta t0
        lda e_vx,x
        beq .hdone
        bmi .fneg
        sec
        sbc t0
        bcs +
        lda #0
+       sta e_vx,x
        jmp .hdone
.fneg:  clc
        adc t0
        bcc +
        lda #0
+       sta e_vx,x
.hdone:
        ; ---- coyote time / jump buffer ----
        lda e_gnd,x
        beq .nocoy
        lda #COYOTE
        sta e_coy,x
        jmp .coydone
.nocoy: lda e_coy,x
        beq .coydone
        dec e_coy,x
.coydone:
        lda e_jreq,x
        beq .nojr
        lda #JBUFFER
        sta e_jbuf,x
        lda #0
        sta e_jreq,x
        jmp .jchk
.nojr:  lda e_jbuf,x
        beq .jchk
        dec e_jbuf,x
.jchk:  lda e_jbuf,x
        beq .nojump
        lda e_coy,x
        beq .nojump
        lda #(256-JUMPV)
        sta e_vy,x
        lda #0
        sta e_jbuf,x
        sta e_coy,x
        sta e_gnd,x
        cpx #0
        bne .nojump
        lda #(SFX_JUMP+1)
        sta sfx_req
.nojump:
        ; variable jump height: releasing UP while rising cuts the jump
        lda e_cut,x
        beq .nocut
        lda e_vy,x
        bpl .nocut
        cmp #(256-JUMPCUT)
        bcs .nocut
        lda e_inp,x
        and #JOY_UP
        bne .nocut
        lda #(256-JUMPCUT)
        sta e_vy,x
.nocut: ; gravity
        lda e_gnd,x
        bne .nograv
        lda e_vy,x
        clc
        adc #GRAV
        bmi .gst
        cmp #MAXFALL
        bcc .gst
        lda #MAXFALL
.gst:   sta e_vy,x
.nograv:
        jsr ent_move_x
        lda e_gnd,x
        bne +
        jsr ent_move_y
+       rts

; ---------------------------------------------------------------------------
ent_move_x:
        lda e_vx,x
        beq .out
        ldy #0
        lda e_vx,x
        bpl +
        ldy #$ff
+       clc
        adc e_xl,x
        sta e_xl,x
        tya
        adc e_xh,x
        sta e_xh,x
        jsr ent_calc_pix
        lda e_vx,x
        bmi .left
        ; moving right: probe column at x+5
        jsr ent_rows_body
        lda #5
        jsr ent_colofs
        sta t6
        jsr col_solid
        bcc .out
        lda t6
        jsr col128              ; col*128
        sec
        lda t0
        sbc #96                 ; - 6px
        sta e_xl,x
        lda t1
        sbc #0
        sta e_xh,x
        lda #0
        sta e_vx,x
        jmp ent_calc_pix
.left:  jsr ent_rows_body
        lda #(256-6)
        jsr ent_colofs
        sta t6
        jsr col_solid
        bcc .out
        lda t6
        clc
        adc #1
        jsr col128              ; (col+1)*128
        clc
        lda t0
        adc #96                 ; + 6px
        sta e_xl,x
        lda t1
        adc #0
        sta e_xh,x
        lda #0
        sta e_vx,x
        jmp ent_calc_pix
.out:   rts

; ---------------------------------------------------------------------------
ent_move_y:
        lda e_cy,x
        sta oldcy
        ldy #0
        lda e_vy,x
        bpl +
        ldy #$ff
+       clc
        adc e_yl,x
        sta e_yl,x
        tya
        adc e_yh,x
        sta e_yh,x
        jsr ent_calc_pix
        lda e_vy,x
        bmi .rising
        ; falling: did the feet cross a floor line?
        lda e_cy,x
        and #$f8
        sta t4                  ; y of the tile row top
        lda oldcy
        cmp t4
        bcc +
        beq +
        rts                     ; was already below the tile top
+       lda e_cy,x
        lsr
        lsr
        lsr
        sta t5
        lda #(256-5)
        jsr ent_colofs
        ldy t5
        jsr tileat
        and #(F_SOLID|F_ONEWAY)
        bne .land
        lda #4
        jsr ent_colofs
        ldy t5
        jsr tileat
        and #(F_SOLID|F_ONEWAY)
        beq .nl
.land:  lda t5
        jsr col128
        lda t0
        sta e_yl,x
        lda t1
        sta e_yh,x
        lda #0
        sta e_vy,x
        lda #1
        sta e_gnd,x
        jsr ent_calc_pix
.nl:    rts
.rising:
        lda e_cy,x
        sec
        sbc #BOX_TOP
        lsr
        lsr
        lsr
        sta t5
        sta t2
        sta t3
        lda #(256-5)
        jsr ent_colofs
        jsr col_solid
        bcs .bump
        lda t5
        sta t2
        sta t3
        lda #4
        jsr ent_colofs
        jsr col_solid
        bcc .nl
.bump:  lda t5
        clc
        adc #1
        jsr col128
        clc
        lda t0
        adc #<(BOX_TOP*16)
        sta e_yl,x
        lda t1
        adc #>(BOX_TOP*16)
        sta e_yh,x
        lda #0
        sta e_vy,x
        jmp ent_calc_pix

; ---------------------------------------------------------------------------
ent_ballistic:
        lda e_vy,x
        clc
        adc #GRAV
        bmi +
        cmp #MAXFALL
        bcc +
        lda #MAXFALL
+       sta e_vy,x
        ldy #0
        lda e_vy,x
        bpl +
        ldy #$ff
+       clc
        adc e_yl,x
        sta e_yl,x
        tya
        adc e_yh,x
        sta e_yh,x
        ldy #0
        lda e_vx,x
        bpl +
        ldy #$ff
+       clc
        adc e_xl,x
        sta e_xl,x
        tya
        adc e_xh,x
        sta e_xh,x
        jmp ent_calc_pix

; ---------------------------------------------------------------------------
ent_climb:
        jsr ent_calc_pix
        lda #0
        sta e_jreq,x
        sta e_vx,x
        sta e_vy,x
        sta e_gnd,x
        lda e_inp,x
        and #JOY_UP
        bne .up
        lda e_inp,x
        and #JOY_DOWN
        bne .down
        jmp .side
.up:    sec
        lda e_yl,x
        sbc #CLIMBV
        sta e_yl,x
        lda e_yh,x
        sbc #0
        sta e_yh,x
        jsr ent_calc_pix
        lda #0
        jsr ent_colofs
        sta t6
        lda e_cy,x
        sec
        sbc #1
        lsr
        lsr
        lsr
        sta t5
        tay
        lda t6
        jsr tileat
        and #F_LADDER
        bne .done
        lda t5                  ; top of the ladder: stand on the floor line
        clc
        adc #1
        jsr col128
        jmp .stand
.down:  clc
        lda e_yl,x
        adc #CLIMBV
        sta e_yl,x
        lda e_yh,x
        adc #0
        sta e_yh,x
        jsr ent_calc_pix
        lda #0
        jsr ent_colofs
        sta t6
        lda e_cy,x
        lsr
        lsr
        lsr
        sta t5
        tay
        lda t6
        jsr tileat
        sta t4
        and #F_LADDER
        bne .done
        lda t4
        and #(F_SOLID|F_ONEWAY)
        beq .free
        lda t5
        jsr col128
.stand: lda t0
        sta e_yl,x
        lda t1
        sta e_yh,x
        lda #0
        sta e_st,x
        lda #1
        sta e_gnd,x
        jmp ent_calc_pix
.free:  lda #0
        sta e_st,x
.done:  rts
.side:  lda e_inp,x
        and #(JOY_LEFT|JOY_RIGHT)
        beq .done
        lda e_cy,x
        and #7
        bne .done
        lda e_yl,x
        and #$0f
        bne .done
        lda #0
        jsr ent_colofs
        sta t6
        lda e_cy,x
        lsr
        lsr
        lsr
        tay
        lda t6
        jsr tileat
        and #(F_SOLID|F_ONEWAY)
        beq .done
        lda #0
        sta e_st,x
        lda #1
        sta e_gnd,x
        lda e_inp,x
        and #JOY_RIGHT
        beq +
        lda #0
        sta e_face,x
        lda #6
        sta e_vx,x
        rts
+       lda #1
        sta e_face,x
        lda #(256-6)
        sta e_vx,x
        rts
