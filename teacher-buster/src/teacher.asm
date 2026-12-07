; ---------------------------------------------------------------------------
;  teachers: AI generates virtual joystick input for the shared physics
; ---------------------------------------------------------------------------
teachers_init:
        lda #0
        sta t_act+1
        sta t_act+2
        sta alive
        sta hits_total
        sta hits_left
        ldy level
        lda lv_nteach,y
        sta nteach
        beq .out
        lda lv_tcol0,y
        sta t0
        lda lv_tfloor0,y
        sta t1
        lda lv_tdir0,y
        sta t2
        lda lv_thits0,y
        sta t3
!ifdef TEST_HITS {
        lda #TEST_HITS
        sta t3
}
        ldx #1
        jsr init_teacher
        ldy level
        lda lv_nteach,y
        cmp #2
        bcc .out
        lda lv_tcol1,y
        sta t0
        lda lv_tfloor1,y
        sta t1
        lda lv_tdir1,y
        sta t2
        lda lv_thits1,y
        sta t3
        ldx #2
        jsr init_teacher
.out:   rts

; X = entity, t0 = column, t1 = floor, t2 = facing, t3 = hits to bust
init_teacher:
        lda t3
        sta t_hits,x
        clc
        adc hits_total
        sta hits_total
        lda t3
        clc
        adc hits_left
        sta hits_left
        lda #1
        sta t_act,x
        inc alive
        lda t2
        pha
        lda t1
        sta t_tfl,x
        lda t0
        ldy t1
        jsr ent_spawn
        pla
        sta e_face,x
        lda #2
        sta e_acc,x
        lda #0
        sta e_cut,x
        sta t_stun,x
        sta t_fx,x
        sta t_cdir,x
        lda #TM_PATROL
        sta t_mode,x
        lda #80
        sta t_wait,x
        lda spd_p
        sta e_maxv,x
        rts

; after the pupil was caught: teachers go back to their start positions
teachers_respawn:
        ldy level
        ldx #1
        lda t_act+1
        cmp #1
        bne +
        lda lv_tcol0,y
        sta t0
        lda lv_tfloor0,y
        sta t1
        lda lv_tdir0,y
        sta t2
        jsr .reset
+       ldy level
        ldx #2
        lda t_act+2
        cmp #1
        bne +
        lda lv_tcol1,y
        sta t0
        lda lv_tfloor1,y
        sta t1
        lda lv_tdir1,y
        sta t2
        jsr .reset
+       rts
.reset: lda t2
        pha
        lda t1
        sta t_tfl,x
        lda t0
        ldy t1
        jsr ent_spawn
        pla
        sta e_face,x
        lda #0
        sta t_stun,x
        sta t_fx,x
        sta t_cdir,x
        lda #TM_PATROL
        sta t_mode,x
        lda #80
        sta t_wait,x
        rts

update_teachers:
        ldx #1
        jsr update_teacher
        ldx #2
update_teacher:
        lda t_act,x
        bne +
        rts
+       cmp #2
        beq .busted
        lda t_stun,x
        beq .ai
        dec t_stun,x            ; dizzy
        lda #0
        sta e_inp,x
        sta e_jreq,x
        jsr ent_update
        jmp ent_animate
.busted:
        dec t_timer,x           ; flying away
        bne +
        lda #0
        sta t_act,x
        rts
+       jmp ent_update

.ai:    lda e_st,x
        cmp #1
        bne .free
        lda t_cdir,x            ; on a ladder: keep climbing
        sta e_inp,x
        jmp ent_update
.free:  ; --- where is the pupil? ---
        lda e_cxl
        sec
        sbc e_cxl,x
        sta t0
        lda e_cxh
        sbc e_cxh,x
        sta t1
        bpl .pr
        lda #1
        sta t6                  ; pupil is to the left
        sec
        lda #0
        sbc t0
        sta t0
        lda #0
        sbc t1
        sta t1
        jmp .absd
.pr:    lda #0
        sta t6
.absd:  lda t1
        beq +
        lda #255
        sta t0                  ; t0 = |dx| (clamped)
+       lda e_cy
        jsr floor_of
        sta t2                  ; pupil floor
        lda e_cy,x
        jsr floor_of
        sta t3                  ; my floor
        ; --- sight ---
        lda pdead
        bne .nosight
        lda t2
        cmp t3
        bne .nosight
        lda t0
        cmp #110
        bcs .nosight
        lda e_face,x
        cmp t6
        beq .see
        lda t0
        cmp #36
        bcs .nosight
.see:   lda t_mode,x
        cmp #TM_CHASE
        beq +
        lda #45
        sta t_fx,x              ; "!"
        lda #TM_CHASE
        sta t_mode,x
+       lda #250
        sta t_timer,x
.nosight:
        lda t_mode,x
        cmp #TM_CHASE
        bne .pat
        dec t_timer,x
        bne +
        lda #TM_PATROL
        sta t_mode,x
        lda #60
        sta t_wait,x
+       lda t2
        sta t_tfl,x
        lda spd_c
        sta e_maxv,x
        jmp .move
.pat:   lda spd_p
        sta e_maxv,x
        lda t_wait,x
        beq .retarget
        dec t_wait,x
        jmp .move
.retarget:
        lda rnd
        and #3
        cmp #3
        bne +
        lda #1
+       sta t_tfl,x
        lda rnd
        and #$7f
        clc
        adc #120
        sta t_wait,x
.move:  lda t_tfl,x
        cmp t3
        beq .same
        jmp .seek
.same:  lda t_mode,x
        cmp #TM_CHASE
        bne .patwalk
        lda t0                  ; chase: run at the pupil
        cmp #5
        bcc .halt
        lda t6
        bne .cl
        lda #JOY_RIGHT
        jmp .si
.cl:    lda #JOY_LEFT
.si:    sta e_inp,x
        jmp .obst
.halt:  lda #0
        sta e_inp,x
        jmp .go
.patwalk:
        lda e_face,x
        bne .pl
        lda #JOY_RIGHT
        jmp .pi
.pl:    lda #JOY_LEFT
.pi:    sta e_inp,x
.obst:  lda e_gnd,x             ; something in the way?
        beq .go
        lda e_inp,x
        and #(JOY_LEFT|JOY_RIGHT)
        beq .go
        and #JOY_RIGHT
        beq .ol
        lda #8
        jmp .oc
.ol:    lda #(256-9)
.oc:    jsr ent_colofs
        sta t6
        lda e_cy,x
        sec
        sbc #4
        lsr
        lsr
        lsr
        tay
        lda t6
        jsr tileat
        and #F_SOLID
        beq .go                 ; free
        lda e_cy,x              ; blocked low: wall or something to hop?
        sec
        sbc #BOX_TOP
        lsr
        lsr
        lsr
        tay
        lda t6
        jsr tileat
        and #F_SOLID
        bne .wall
        lda #1
        sta e_jreq,x            ; hop over the desk
        jmp .go
.wall:  lda t_mode,x
        cmp #TM_CHASE
        beq .stopw
        lda e_face,x
        eor #1
        sta e_face,x
        lda e_inp,x
        eor #(JOY_LEFT|JOY_RIGHT)
        sta e_inp,x
        jmp .go
.stopw: lda #0
        sta e_inp,x
.go:    jsr ent_update
        jmp ent_animate

; ---- other floor: find the nearest ladder in the right direction ----
.seek:  lda t_tfl,x
        cmp t3
        bcc .goup
        lda t3                  ; down: connection = my floor
        sta t4
        lda #JOY_DOWN
        sta t5
        jmp .lad
.goup:  lda t3
        sec
        sbc #1
        sta t4
        lda #JOY_UP
        sta t5
.lad:   lda level               ; index = level*6 + conn*3
        asl
        sta t6
        asl
        clc
        adc t6
        sta t6
        lda t4
        asl
        clc
        adc t4
        clc
        adc t6
        tay
        lda #0
        jsr ent_colofs
        sta tcol_t              ; my tile column
        lda #255
        sta best_d
        lda #3
        sta t4
.ll:    lda lv_lad,y
        cmp #255
        beq .ln
        sec
        sbc tcol_t
        bcs +
        eor #$ff
        adc #1
+       cmp best_d
        bcs .ln
        sta best_d
        lda lv_lad,y
        sta best_c
.ln:    iny
        dec t4
        bne .ll
        lda best_d
        cmp #255
        beq .nolad
        lda best_d
        beq .atlad
        lda best_c              ; walk towards the ladder
        cmp tcol_t
        bcc .wl
        lda #JOY_RIGHT
        jmp .wi
.wl:    lda #JOY_LEFT
.wi:    sta e_inp,x
        jmp .obst
.atlad: lda t5
        sta e_inp,x
        sta t_cdir,x
        jmp .go
.nolad: lda t3
        sta t_tfl,x
        jmp .patwalk

; ---------------------------------------------------------------------------
;  teacher X was hit by a paper ball (shot direction taken from tmp_y slot)
; ---------------------------------------------------------------------------
teacher_hit:
        lda t_stun,x
        bne .out2
        ldy tmp_y
        lda s_vx,y
        sta t6
        dec t_hits,x
        dec hits_left
        lda #1
        sta hud_dirty
        lda #0
        sta t0
        lda #1
        sta t1
        jsr add_score
        lda #0
        sta e_inp,x
        lda t_hits,x
        beq .bust
        lda #110
        sta t_stun,x
        lda #TM_CHASE
        sta t_mode,x
        lda #200
        sta t_timer,x
        lda #0
        sta t_fx,x
        lda t6                  ; knock back
        bmi +
        lda #28
        jmp ++
+       lda #(256-28)
++      sta e_vx,x
        lda #(SFX_HIT+1)
        sta sfx_req
.out2:  rts
.bust:  lda #2
        sta t_act,x
        sta e_st,x
        lda #(256-95)
        sta e_vy,x
        lda t6
        bmi +
        lda #22
        jmp ++
+       lda #(256-22)
++      sta e_vx,x
        lda #75
        sta t_timer,x
        dec alive
        lda #$50
        sta t0
        lda #$02
        sta t1
        jsr add_score
        lda #(SFX_BUSTED+1)
        sta sfx_req
        rts
