; ---------------------------------------------------------------------------
;  player
; ---------------------------------------------------------------------------
player_spawn:
        ldy level
        lda lv_pcol,y
        pha
        lda lv_pfloor,y
        tay
        pla
!ifdef TEST_PCOL {
        lda #TEST_PCOL
        ldy #TEST_PFLOOR
}
        ldx #0
        jsr ent_spawn
        lda #28
        sta e_maxv
        lda #3
        sta e_acc
        lda #1
        sta e_cut
        lda #0
        sta e_face
        sta pdead
        sta throwtimer
        sta shotcool
        lda #250
        sta regen
        rts

update_player:
        ldx #0
        lda joy
        and #$0f
        sta e_inp
        lda joynew
        and #JOY_UP
        beq +
        lda #1
        sta e_jreq
+       jsr ent_update
        jsr ent_animate
        lda shotcool
        beq +
        dec shotcool
+       lda throwtimer
        beq +
        dec throwtimer
+       lda pinv
        beq +
        dec pinv
+       dec regen               ; slow paper supply so the pupil never gets stuck
        bne +
        lda #250
        sta regen
        lda ammo
        cmp #3
        bcs +
        inc ammo
        lda #1
        sta hud_dirty
+       ; throw paper
        lda joy
        and #JOY_FIRE
        beq .nothrow
        lda shotcool
        bne .nothrow
        lda e_st
        bne .nothrow
        lda ammo
        beq .nothrow
        jsr spawn_shot
.nothrow:
        rts

; advance the run-cycle counter for entity X
ent_animate:
        lda e_gnd,x
        beq .out
        lda e_vx,x
        beq .out
        bpl +
        eor #$ff
        clc
        adc #1
+       lsr
        lsr
        lsr
        clc
        adc #1
        clc
        adc e_anim,x
        sta e_anim,x
.out:   rts

; items under the player
check_items:
        ldx #0
        lda #0
        jsr ent_colofs
        sta t6
        lda e_cy
        sec
        sbc #4
        lsr
        lsr
        lsr
        sta t5
        jsr .check
        lda e_cy
        sec
        sbc #12
        lsr
        lsr
        lsr
        sta t5
.check: lda t6
        ldy t5
        jsr tileat
        and #(F_AMMO|F_BONUS|F_LIFE)
        beq .none
        sta t4
        lda #0                  ; remove the item from the screen
        ldy #0
        sta (tp),y
        lda t4
        and #F_AMMO
        beq +
        lda ammo
        clc
        adc #3
        cmp #10
        bcc ++
        lda #9
++      sta ammo
        jmp .got
+       lda t4
        and #F_BONUS
        beq +
        lda #$50
        sta t0
        lda #0
        sta t1
        jsr add_score
        jmp .got
+       lda lives               ; extra life
        cmp #5
        bcs .got
        inc lives
.got:   lda #(SFX_PICK+1)
        sta sfx_req
        lda #1
        sta hud_dirty
.none:  rts

; the pupil gets caught
player_die:
        lda #1
        sta pdead
        lda #2
        sta e_st
        lda #(256-100)
        sta e_vy
        lda #0
        sta e_vx
        lda #GS_DEAD
        sta gstate
        lda #100
        sta gtimer
        lda lives
        beq +
        dec lives
+       lda #(SFX_DIE+1)
        sta sfx_req
        lda #1
        sta hud_dirty
        rts

; does a teacher touch the pupil?
check_player_hit:
        lda pinv
        bne .out
        ldx #1
        jsr .one
        ldx #2
        jsr .one
.out:   rts
.one:   lda t_act,x
        cmp #1
        bne .out
        lda t_stun,x
        bne .out
        lda e_cxl               ; horizontal distance (16 bit, signed)
        sec
        sbc e_cxl,x
        sta t0
        lda e_cxh
        sbc e_cxh,x
        sta t1
        bpl .pos
        sec
        lda #0
        sbc t0
        sta t0
        lda #0
        sbc t1
        sta t1
.pos:   lda t1
        bne .out
        lda t0
        cmp #10
        bcs .out
        lda e_cy                ; vertical distance
        sec
        sbc e_cy,x
        bcs +
        eor #$ff
        adc #1
+       cmp #16
        bcs .out
        pla                     ; drop the return address of ".one"
        pla
        jmp player_die
