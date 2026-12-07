; ===========================================================================
;  TEACHER BUSTER  -  a C64 remake in 6502 assembler
;  Assemble with:  acme -f cbm -I src -I build -o teacherbuster.prg src/main.asm
; ===========================================================================
!cpu 6502
!src "defs.asm"

* = $0801
        !byte $0b,$08,$0a,$00,$9e      ; 10 SYS 2064
        !text "2064"
        !byte 0,0,0

* = $0810
start:
        sei
        cld
        ldx #$ff
        txs
        lda #$35                        ; all RAM + I/O, no ROMs
        sta $01
        lda #$7f
        sta CIA1_ICR
        sta CIA2_ICR
        lda CIA1_ICR
        lda CIA2_ICR
        lda #<nmi_handler
        sta $fffa
        lda #>nmi_handler
        sta $fffb
        lda #<irq_handler
        sta $fffe
        lda #>irq_handler
        sta $ffff
        ; clear game variables
        lda #0
        ldx #$02
-       sta $00,x
        inx
        cpx #$c0
        bne -
        ; keyboard / joystick ports
        lda #$ff
        sta CIA1_DDRA
        lda #$00
        sta CIA1_DDRB
        ; VIC bank 1 ($4000-$7fff)
        lda CIA2_DDRA
        ora #3
        sta CIA2_DDRA
        lda CIA2_PRA
        and #$fc
        ora #2
        sta CIA2_PRA
        lda #$20                        ; screen $4800, chars $4000
        sta VIC_MEMPTR
        lda #$18                        ; multicolour char mode enabled, 40 cols
        sta VIC_CTRL2
        lda #0
        sta VIC_BORDER
        sta VIC_BG0
        lda #10
        sta VIC_SMC0
        lda #0
        sta VIC_SMC1
        lda #%00000111
        sta VIC_SPRMC
        lda #0
        sta $d01b                       ; sprites in front
        sta $d017
        sta $d01d
        lda #$ff
        sta rnd
        jsr sid_init
        jsr clear_screen
        jsr title_init
        lda #GS_TITLE
        sta gstate
        ; raster interrupt
        lda #$01
        sta VIC_IRQEN
        lda #10
        sta VIC_RASTER
        lda #$1b
        sta VIC_CTRL1
        lda #$ff
        sta VIC_IRQFLAG
        cli

; ---------------------------------------------------------------------------
main_loop:
        lda frame
-       cmp frame
        beq -
!ifdef TEST {
        lda frame
        sec
        sbc lastf
        cmp #2
        bcc +
        inc overrun             ; logic took more than one frame
+       lda frame
        sta lastf
}
        jsr read_input
        jsr rnd_next
        lda gstate
        asl
        tax
        lda state_table,x
        sta ptr
        lda state_table+1,x
        sta ptr+1
        jsr .call
        jmp main_loop
.call:  jmp (ptr)

state_table:
        !word st_title, st_ready, st_play, st_dead, st_clear, st_over, st_pause

nmi_handler:
        rti

!src "irq.asm"
!src "sound.asm"
!src "input.asm"
!src "util.asm"
!src "text.asm"
!src "entity.asm"
!src "player.asm"
!src "teacher.asm"
!src "shots.asm"
!src "level.asm"
!src "hud.asm"
!src "sprites.asm"
!src "game.asm"
!src "title.asm"

!ifdef TEST {
!src "test_script.inc"
}
CODE_END:
!if CODE_END > $3fff {
    !error "code overflows into VIC bank data"
}

!src "assets.inc"
