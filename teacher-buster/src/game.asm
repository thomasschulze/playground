; ---------------------------------------------------------------------------
;  game flow
; ---------------------------------------------------------------------------
new_game:
        lda #0
        sta score
        sta score+1
        sta score+2
        sta level
        sta round
!ifdef TEST_LEVEL {
        lda #TEST_LEVEL
        sta level
}
        lda #3
        sta lives
        lda #5
        sta ammo
        ; fall through

start_level:
        jsr hide_sprites
        lda level
        jsr load_level
        lda round               ; speeds grow every round
        asl
        sta t0
        ldy level
        lda lv_pspd,y
        clc
        adc t0
        cmp #20
        bcc +
        lda #20
+       sta spd_p
        lda lv_cspd,y
        clc
        adc t0
        cmp #26
        bcc +
        lda #26
+       sta spd_c
        lda #0
        sta s_act
        sta s_act+1
        sta s_act+2
        sta pinv
        jsr player_spawn
        jsr teachers_init
        jsr hud_init
        ldy level
        lda lv_name_lo,y
        sta ptr
        lda lv_name_hi,y
        sta ptr+1
        lda #<str_ready
        sta ptr3
        lda #>str_ready
        sta ptr3+1
        jsr banner_show
        lda #GS_READY
        sta gstate
        lda #110
        sta gtimer
        jmp build_sprites

st_ready:
        jsr build_sprites
        dec gtimer
        bne +
        jsr banner_hide
        lda #GS_PLAY
        sta gstate
+       rts

st_play:
        lda joynew
        and #JOY_PAUSE
        beq +
        lda #<str_paused
        sta ptr
        lda #>str_paused
        sta ptr+1
        lda #<str_pausehint
        sta ptr3
        lda #>str_pausehint
        sta ptr3+1
        jsr banner_show
        lda #GS_PAUSE
        sta gstate
        rts
+       jsr update_player
        jsr check_items
        jsr update_teachers
        jsr update_shots
        jsr check_player_hit
        jsr build_sprites
        jsr hud_update
!ifdef TEST {
        jsr dbg_show
}
        lda gstate
        cmp #GS_PLAY
        bne .ret
        lda alive
        bne .ret
        ; all teachers busted!
        lda #0
        sta t0
        lda #5
        sta t1
        jsr add_score
        lda #<str_cleared
        sta ptr
        lda #>str_cleared
        sta ptr+1
        lda #<str_bonus
        sta ptr3
        lda #>str_bonus
        sta ptr3+1
        jsr banner_show
        lda #(SFX_CLEAR+1)
        sta sfx_req
        lda #GS_CLEAR
        sta gstate
        lda #170
        sta gtimer
.ret:   rts

st_pause:
        lda joynew
        and #JOY_PAUSE
        beq +
        jsr banner_hide
        lda #GS_PLAY
        sta gstate
+       rts

st_dead:
        ldx #0
        jsr ent_update          ; tumbling pupil
        jsr update_shots
        jsr build_sprites
        jsr hud_update
        dec gtimer
        bne .ret2
        lda lives
        beq .over
        jsr player_spawn
        jsr teachers_respawn
        lda #120
        sta pinv
        lda #GS_PLAY
        sta gstate
.ret2:  rts
.over:  lda #<str_gameover
        sta ptr
        lda #>str_gameover
        sta ptr+1
        lda #<str_pressfire
        sta ptr3
        lda #>str_pressfire
        sta ptr3+1
        jsr banner_show
        lda #GS_OVER
        sta gstate
        lda #120
        sta gtimer
        rts

st_clear:
        jsr update_teachers
        jsr update_shots
        jsr build_sprites
        jsr hud_update
        dec gtimer
        bne .r
        jsr banner_hide
        inc level
        lda level
        cmp #NLEVELS
        bcc +
        lda #0
        sta level
        inc round
+       jmp start_level
.r:     rts

st_over:
        jsr build_sprites
        lda gtimer
        beq .w
        dec gtimer
        rts
.w:     lda joynew
        and #JOY_FIRE
        beq .r2
        jsr banner_hide
        jmp title_init
.r2:    rts

!ifdef TEST {
; debug overlay (test builds only): frame, pupil x, y, vx, state in hex on row 24
dbg_show:
        ldx #0
        lda frame
        jsr .hex
        lda e_cxl
        jsr .hex
        lda e_cy
        jsr .hex
        lda e_vx
        jsr .hex
        lda e_st
        jsr .hex
        lda e_gnd
        jsr .hex
        lda e_cxl+1
        jsr .hex
        lda e_cxh+1
        jsr .hex
        lda e_cy+1
        jsr .hex
        lda overrun
        jsr .hex
        rts
.hex:   pha
        lsr
        lsr
        lsr
        lsr
        jsr .nib
        pla
        and #$0f
        jsr .nib
        lda #' '
        sta SCREEN+24*40+1,x
        lda #1
        sta COLORRAM+24*40+1,x
        inx
        rts
.nib:   cmp #10
        bcc +
        adc #6                  ; carry set -> +7
+       adc #'0'
        sta SCREEN+24*40+1,x
        lda #1
        sta COLORRAM+24*40+1,x
        inx
        rts
}
