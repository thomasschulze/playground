; ---------------------------------------------------------------------------
;  SID: voice 1 lead, voice 2 bass, voice 3 drums + sound effects
; ---------------------------------------------------------------------------
sid_init:
        ldx #$18
        lda #0
-       sta SID,x
        dex
        bpl -
        lda #$0f
        sta SID+$18
        ; voice 1: lead (pulse)
        lda #$00
        sta SID+2
        lda #$06
        sta SID+3
        lda #$06
        sta SID+5
        lda #$a4
        sta SID+6
        ; voice 2: bass (pulse)
        lda #$00
        sta SID+9
        lda #$03
        sta SID+10
        lda #$05
        sta SID+12
        lda #$a2
        sta SID+13
        ; voice 3 pulse width for effects
        lda #$00
        sta SID+16
        lda #$08
        sta SID+17
        lda #0
        sta mus_pos
        sta sfx_t
        sta sfx_prio
        lda #1
        sta mus_cnt
        lda #1
        sta mus_on
        rts

; A = sfx id
sfx_play:
        tax
        lda sfx_prio_tab,x
        ldy sfx_t
        beq .go
        cmp sfx_prio
        bcc .skip
.go:    sta sfx_prio
        lda sfx_f_lo,x
        sta sfx_fl
        lda sfx_f_hi,x
        sta sfx_fh
        lda sfx_d_lo,x
        sta sfx_dl
        lda sfx_d_hi,x
        sta sfx_dh
        lda sfx_wave,x
        sta sfx_ctl
        lda sfx_dur,x
        sta sfx_t
        lda sfx_ad,x
        sta SID+19
        lda sfx_sr,x
        sta SID+20
        lda sfx_fl
        sta SID+14
        lda sfx_fh
        sta SID+15
        lda sfx_ctl
        sta SID+18              ; gate off first (retrigger)
        ora #1
        sta SID+18
.skip:  rts

music_tick:
        lda sfx_req             ; effect requested by the main loop?
        beq +
        sec
        sbc #1
        jsr sfx_play
        lda #0
        sta sfx_req
+       lda mus_on
        beq .sfx
        dec mus_cnt
        bne .sfx
        lda #5
        sta mus_cnt
        ldx mus_pos
        ; lead
        lda song_lead,x
        beq .lrest
        cmp #255
        beq .bass
        tay
        lda freq_lo,y
        sta SID
        lda freq_hi,y
        sta SID+1
        lda #$40
        sta SID+4
        lda #$41
        sta SID+4
        jmp .bass
.lrest: lda #$40
        sta SID+4
.bass:  lda song_bass,x
        beq .brest
        tay
        lda freq_lo,y
        sta SID+7
        lda freq_hi,y
        sta SID+8
        lda #$40
        sta SID+11
        lda #$41
        sta SID+11
        jmp .drum
.brest: lda #$40
        sta SID+11
.drum:  lda song_drum,x
        beq .adv
        sec
        sbc #1                  ; 1 -> KICK(0), 2 -> HAT(1)
        stx irq_x
        jsr sfx_play
        ldx irq_x
.adv:   inx
        cpx #SONG_LEN
        bne +
        ldx #0
+       stx mus_pos
.sfx:   lda sfx_t
        beq .done
        dec sfx_t
        bne .upd
        lda sfx_ctl             ; gate off
        sta SID+18
        lda #0
        sta sfx_prio
        rts
.upd:   clc
        lda sfx_fl
        adc sfx_dl
        sta sfx_fl
        sta SID+14
        lda sfx_fh
        adc sfx_dh
        sta sfx_fh
        sta SID+15
.done:  rts

; effect tables:      KICK   HAT    JUMP   THROW  HIT    PICK   DIE    CLEAR  MENU   BUSTED
sfx_wave:  !byte $80,$80,$40,$80,$20,$40,$20,$40,$10,$20
sfx_f_lo:  !byte $00,$00,$00,$00,$00,$00,$00,$00,$00,$00
sfx_f_hi:  !byte $10,$50,$0c,$30,$30,$16,$38,$10,$14,$38
sfx_d_lo:  !byte $c0,$00,$80,$00,$00,$00,$a0,$80,$80,$e0
sfx_d_hi:  !byte $ff,$00,$00,$fe,$ff,$02,$ff,$00,$01,$ff
sfx_dur:   !byte 6,3,10,9,18,8,45,30,6,30
sfx_ad:    !byte $03,$01,$00,$00,$00,$00,$00,$00,$00,$00
sfx_sr:    !byte $00,$00,$f1,$a1,$f3,$f1,$f4,$f3,$f1,$f3
sfx_prio_tab: !byte 0,0,1,1,1,1,1,1,1,1
