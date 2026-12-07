; ===========================================================================
;  TEACHER BUSTER - constants and memory map
; ===========================================================================

; ---- hardware -------------------------------------------------------------
VIC      = $d000
SPR_X0   = $d000
SPR_MSB  = $d010
VIC_CTRL1 = $d011
VIC_RASTER = $d012
VIC_SPREN = $d015
VIC_CTRL2 = $d016
VIC_MEMPTR = $d018
VIC_IRQFLAG = $d019
VIC_IRQEN = $d01a
VIC_SPRMC = $d01c
VIC_BORDER = $d020
VIC_BG0  = $d021
VIC_BG1  = $d022
VIC_BG2  = $d023
VIC_SMC0 = $d025
VIC_SMC1 = $d026
VIC_SCOL = $d027
SID      = $d400
COLORRAM = $d800
CIA1_PRA = $dc00
CIA1_PRB = $dc01
CIA1_DDRA = $dc02
CIA1_DDRB = $dc03
CIA1_ICR = $dc0d
CIA2_PRA = $dd00
CIA2_DDRA = $dd02
CIA2_ICR = $dd0d

; ---- joystick / virtual input bits ---------------------------------------
JOY_UP    = 1
JOY_DOWN  = 2
JOY_LEFT  = 4
JOY_RIGHT = 8
JOY_FIRE  = 16
JOY_PAUSE = 32

; ---- physics (units: 1/16 pixel per frame / frame^2) ----------------------
GRAV      = 6
MAXFALL   = 110
JUMPV     = 76
JUMPCUT   = 30
CLIMBV    = 20
COYOTE    = 6
JBUFFER   = 6
ACC_AIR   = 2
FRIC_GND  = 4
FRIC_AIR  = 1
BOX_TOP   = 20            ; hitbox height in pixels
SHOT_GRAV = 2

; ---- game states ----------------------------------------------------------
GS_TITLE  = 0
GS_READY  = 1
GS_PLAY   = 2
GS_DEAD   = 3
GS_CLEAR  = 4
GS_OVER   = 5
GS_PAUSE  = 6

; teacher modes
TM_PATROL = 0
TM_CHASE  = 1

; sound effect ids
SFX_KICK  = 0
SFX_HAT   = 1
SFX_JUMP  = 2
SFX_THROW = 3
SFX_HIT   = 4
SFX_PICK  = 5
SFX_DIE   = 6
SFX_CLEAR = 7
SFX_MENU  = 8
SFX_BUSTED = 9

; ---- zero page ------------------------------------------------------------
t0 = $02
t1 = $03
t2 = $04
t3 = $05
t4 = $06
t5 = $07
t6 = $08
t7 = $09
ptr  = $0a          ; word
ptr2 = $0c          ; word
tp   = $0e          ; word (tile pointer)
frame = $10
rnd  = $11
joy  = $12
joyprev = $13
joynew = $14
gstate = $15
level = $16
lives = $17
ammo = $18
gtimer = $19        ; word
score = $1b         ; 3 bytes BCD, low first
hiscore = $1e       ; 3 bytes BCD
hud_dirty = $21
irq_phase = $22
box_on = $23
cfg_bg = $24
cfg_c1 = $25
cfg_c2 = $26
nteach = $27
hits_total = $28
hits_left = $29
shotcool = $2a
pinv = $2b
throwtimer = $2c
round = $2d
alive = $2e         ; teachers still in play
bonus_flash = $2f

; entity arrays: index 0 = player, 1..2 = teachers (3 bytes each)
e_xl   = $30
e_xh   = $33
e_yl   = $36
e_yh   = $39
e_vx   = $3c
e_vy   = $3f
e_st   = $42        ; 0 free, 1 climb, 2 ballistic (dead)
e_gnd  = $45
e_face = $48        ; 0 right, 1 left
e_coy  = $4b
e_jbuf = $4e
e_inp  = $51
e_maxv = $54
e_acc  = $57
e_cxl  = $5a
e_cxh  = $5d
e_cy   = $60
e_anim = $63
e_jreq = $66
e_cut  = $69
; teacher AI arrays (index 1..2)
t_act  = $6c        ; 0 none, 1 active, 2 busted (leaving)
t_mode = $6f
t_timer = $72
t_hits = $75
t_stun = $78
t_tfl  = $7b        ; target floor
t_wait = $7e        ; retarget timer
t_fx   = $81        ; alert bubble timer
; shots (3)
s_act  = $84
s_xl   = $87
s_xh   = $8a
s_yl   = $8d
s_yh   = $90
s_vx   = $93
s_vy   = $96
pdead  = $99
oldcy  = $9a
colt   = $9b
spd_p  = $9c
spd_c  = $9d
tmp_x  = $9e
tmp_y  = $9f
msg_t  = $a0
title_x = $a1       ; word
title_t = $a3
txtcol = $a4
curcol = $a5
cptr = $a6          ; word (colour RAM pointer)
cur = $a8
fl_t = $a9
fl_p = $aa
sfx_req = $ab
t_cdir = $b0        ; teacher ladder direction (3)
best_d = $b3
best_c = $b4
tcol_t = $b5
respawn = $b6
ptr3 = $b7          ; word
ts_ptr = $ba        ; test script pointer (word)
ts_cnt = $bc
ts_bits = $bd
lastf = $be
overrun = $bf
regen = $c0
irq_x = $ac

; ---- absolute RAM ----------------------------------------------------------
spr_xl  = $0300     ; 8
spr_y   = $0308     ; 8
spr_ptr = $0310     ; 8
spr_col = $0318     ; 8
spr_msb = $0320
spr_en  = $0321
mus_cnt = $0330
mus_pos = $0331
mus_on  = $0332
sfx_t   = $0333
sfx_fl  = $0334
sfx_fh  = $0335
sfx_dl  = $0336
sfx_dh  = $0337
sfx_ctl = $0338
sfx_prio = $0339

SAVE_SCR = $4c00    ; saved screen rows under banner
SAVE_COL = $4d00
