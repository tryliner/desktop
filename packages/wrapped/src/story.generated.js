export const CSS = "*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}\n:host{display:block}\n.root{position:absolute;inset:0;overflow:hidden;background:#050505;color:#fff;font-family:\"LM\",-apple-system,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overscroll-behavior:none}\n.root{touch-action:none}\nimg{display:block;-webkit-user-drag:none;pointer-events:none}\nbutton{font:inherit;color:inherit;background:none;border:0;cursor:pointer;outline:none}\nbutton:focus-visible{box-shadow:0 0 0 3px rgba(196,232,168,.55)}\n#ambient{position:absolute;inset:-20%;width:140%;height:140%;opacity:.5;filter:blur(60px);pointer-events:none;transform:translateZ(0)}\n#stage{position:absolute;width:413px;height:747px;transform-origin:0 0;overflow:hidden;background:#0c0c0c;isolation:isolate}\n.card #stage{border-radius:30px}\n#bg{position:absolute;inset:0;width:100%;height:100%}\n#view{position:absolute;left:0;width:413px;height:747px;top:var(--dy,0px)}\n.scene{position:absolute;inset:0}\n.scene.leaving{pointer-events:none}\n.abs{position:absolute}\n.x{font-family:\"LX\",-apple-system,system-ui,sans-serif}\n.center{left:0;width:413px;text-align:center}\n.line{display:block;white-space:nowrap}\n.ch{display:inline-block;white-space:pre;will-change:transform,opacity}\n.dim{color:rgba(255,255,255,.72)}\n.shade{position:absolute;left:0;top:0;width:100%;height:120px;background:linear-gradient(#0c0c0c,rgba(12,12,12,0));pointer-events:none;z-index:9}\n.round{position:absolute;top:calc(14px + var(--safe-t,0px));width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.1);-webkit-backdrop-filter:blur(19px);backdrop-filter:blur(19px);display:flex;align-items:center;justify-content:center;z-index:20;transition:transform .25s cubic-bezier(.22,1,.36,1),background .2s}\n.round::after{content:'';position:absolute;inset:-5px}\n.round svg{width:22px;height:22px}\n.card .round{width:38px;height:38px}\n.card .round svg{width:19px;height:19px}\n.round:active{transform:scale(.88);background:rgba(255,255,255,.2)}\n#close{left:12px}\n#share{right:13px}\n#brand{position:absolute;left:24px;bottom:calc(52px + var(--safe-b,0px));z-index:10;pointer-events:none;transition:opacity .4s,transform .5s cubic-bezier(.2,.8,.2,1)}\n#dots{position:absolute;left:0;width:100%;bottom:calc(14px + var(--safe-b,0px));display:flex;justify-content:center;gap:3px;z-index:20}\n.dot{position:relative;width:8px;height:8px;border-radius:4px;background:rgba(255,255,255,.24);overflow:hidden;transition:width .45s cubic-bezier(.22,1,.36,1)}\n.dot.on{width:30px}\n.dot i{position:absolute;left:0;top:0;bottom:0;width:100%;background:rgba(255,255,255,.75);border-radius:4px;transform-origin:0 50%;transform:scaleX(0)}\n.pill{position:absolute;left:0;width:413px;top:calc(19px + var(--safe-t,0px) - var(--dy,0px));display:flex;justify-content:center;gap:11px;z-index:12;pointer-events:none}\n.pill .in{display:flex;gap:11px;align-items:center}\n.pill img{width:37px;height:37px;border-radius:8px}\n.pill b{display:block;font-weight:400;font-size:17px;line-height:20px}\n.pill span{display:block;font-size:12px;line-height:17px;color:rgba(255,255,255,.66)}\n.eq{display:inline-flex;gap:2px;align-items:flex-end;height:13px;margin-left:6px}\n.eq i{width:3px;height:13px;border-radius:2px;background:#c4e8a8;transform-origin:50% 100%;animation:eq .8s ease-in-out infinite alternate}\n.eq i:nth-child(2){animation-delay:-.5s;animation-duration:.6s}\n.eq i:nth-child(3){animation-delay:-.3s;animation-duration:.95s}\n@keyframes eq{from{transform:scaleY(.25)}to{transform:scaleY(1)}}\n.round-img{border-radius:50%;overflow:hidden}\n.pic{width:100%;height:100%;object-fit:cover;border-radius:inherit}\n.avatar-pos{position:absolute;left:0;top:0;width:264px;height:264px;will-change:transform,opacity;transition:transform 1s cubic-bezier(.55,0,.15,1),opacity .8s}\n.avatar-pos .round-img{position:relative}\n.avatar-pos .rank{position:absolute;left:0;top:-178px;width:264px;height:343px;z-index:-1;text-align:center;font-size:264px;line-height:343px}\n.avatar-pos .haze{position:absolute;inset:0;filter:blur(14px) brightness(.7);transform:translateZ(0);transition:opacity .8s}\n.hit{cursor:pointer}\n.digit{display:inline-block;height:1em;overflow:hidden;vertical-align:top;line-height:1em}\n.digit span{display:block;will-change:transform}\n.digit span i{display:block;font-style:normal;height:1em;text-align:center}\n.cta{display:inline-flex;align-items:center;justify-content:center;gap:9px;height:56px;padding:0 34px;border-radius:28px;background:#c4e8a8;color:#10160b;font-size:17px;transition:transform .25s cubic-bezier(.22,1,.36,1)}\n.cta:active{transform:scale(.93)}\n.chip{display:inline-flex;align-items:center;justify-content:center;height:44px;padding:0 20px;border-radius:22px;background:rgba(255,255,255,.12);font-size:15px;white-space:nowrap;transition:transform .25s cubic-bezier(.22,1,.36,1),background .25s,color .25s}\n.chip:active{transform:scale(.92)}\n.chip.sel{background:#c4e8a8;color:#10160b}\n.badge{display:inline-flex;align-items:center;justify-content:center;border-radius:40px;background:rgba(255,255,255,.1)}\n.tile{position:absolute;border-radius:20px;overflow:visible;transition:left .6s cubic-bezier(.22,1,.36,1),top .6s cubic-bezier(.22,1,.36,1),width .6s cubic-bezier(.22,1,.36,1),height .6s cubic-bezier(.22,1,.36,1),opacity .4s}\n.tile .bob{width:100%;height:100%;border-radius:20px}\n.tile .tag{position:absolute;left:-7px;top:-7px;min-width:34px;height:26px;border-radius:13px;background:#c4e8a8;color:#10160b;font-size:13px;display:flex;align-items:center;justify-content:center;transform:scale(0);transition:transform .4s cubic-bezier(.22,1,.36,1)}\n.tile.seen .tag{transform:scale(1)}\n.tile.big .tag{transform:scale(0)}\n.case{position:absolute;transform-style:preserve-3d;width:100%;height:100%}\n.case .face{position:absolute;inset:0;border-radius:24px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden}\n.case .face.back{transform:rotateY(180deg) translateZ(1px)}\n.case .face.back img{filter:saturate(1.3) brightness(.55)}\n#toast{position:absolute;left:50%;top:calc(76px + var(--safe-t,0px));transform:translate(-50%,-10px);opacity:0;z-index:40;background:rgba(30,30,30,.92);border-radius:22px;padding:12px 20px;font-size:14px;white-space:nowrap;pointer-events:none;transition:.35s cubic-bezier(.2,.9,.2,1)}\n#toast.on{opacity:1;transform:translate(-50%,0)}\n#mute{right:65px}\n.card #mute{right:59px}\n#mute .cross,#mute.off .waves{display:none}\n#mute.off .cross{display:inline}\n.round,#brand,#dots,.pill{transition:opacity .25s,transform .25s cubic-bezier(.22,1,.36,1),background .2s}\n.held .round,.held #brand,.held #dots,.held #dots{opacity:0;pointer-events:none}\n.month{position:absolute;width:116px;height:52px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:14px;background:rgba(255,255,255,.1);transition:background .3s,color .3s}\n.month.live{background:#c4e8a8;color:#10160b}\n.meter{height:14px;border-radius:7px;background:rgba(255,255,255,.09);overflow:hidden}\n.meter i{display:block;height:100%;border-radius:7px;transform-origin:0 50%}\n.meter i.real{background:#c4e8a8}\n.meter i.guess{background:repeating-linear-gradient(115deg,rgba(196,232,168,.55) 0 8px,rgba(196,232,168,.25) 8px 16px)}\n.step-out{pointer-events:none}\n.round[hidden]{display:none}\n.live .eq i{animation:none;transform:scaleY(calc(.2 + var(--level,0)*.8))}\n.live .eq i:nth-child(2){transform:scaleY(calc(.2 + var(--kick,0)*.8))}\n#picker{position:fixed;left:16px;top:16px;bottom:16px;width:288px;z-index:60;display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:22px;background:rgba(20,20,20,.94);touch-action:pan-y}\n#picker input{font:inherit;font-size:15px;color:#fff;background:rgba(255,255,255,.08);border:0;outline:none;border-radius:14px;padding:11px 14px;-webkit-user-select:text;user-select:text}\n#picker ul{list-style:none;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;flex:1}\n#picker li button{display:flex;gap:10px;align-items:center;width:100%;padding:6px;border-radius:12px;text-align:left}\n#picker li button:hover{background:rgba(255,255,255,.07)}\n#picker li button.on{background:rgba(196,232,168,.2)}\n#picker img{width:40px;height:40px;border-radius:8px;object-fit:cover;flex:none}\n#picker span{min-width:0;display:block}\n#picker b,#picker i{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-style:normal}\n#picker b{font-size:13px;font-weight:600}\n#picker i{font-size:11px;color:rgba(255,255,255,.55)}\n#pick{display:none;position:fixed;right:10px;bottom:10px;z-index:61;width:40px;height:40px;border-radius:50%;background:rgba(40,40,40,.92);font-size:18px}\n@media (max-width:1099px),(max-height:500px){\n#pick{display:block}\n#picker{display:none;left:8px;right:8px;top:8px;bottom:58px;width:auto}\n#picker.open{display:flex}\n}\n#playing{position:absolute;left:71px;top:calc(14px + var(--safe-t,0px));width:212px;height:44px;z-index:10;opacity:0;transform:translateY(-12px);transition:opacity .35s,transform .35s;pointer-events:none}\n#playing.on{opacity:1;transform:none}\n#playing.quiet{opacity:0}\n.now{position:absolute;inset:0;display:flex;gap:9px;align-items:center;justify-content:center}\n#playing img{width:34px;height:34px;border-radius:8px;object-fit:cover;flex:none}\n#playing span{min-width:0;display:block}\n#playing b,#playing i{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-style:normal}\n#playing b{font-size:13px;line-height:17px;letter-spacing:-.01em}\n#playing i{font-size:13px;line-height:16px;color:rgba(255,255,255,.72)}\n.slide{-webkit-appearance:none;appearance:none;width:100%;height:56px;background:transparent;margin:0;touch-action:none}\n.slide::-webkit-slider-runnable-track{height:56px;background:transparent}\n.slide::-webkit-slider-thumb{-webkit-appearance:none;width:44px;height:56px;background:transparent}\n.slide::-moz-range-track{height:56px;background:transparent}\n.slide::-moz-range-thumb{width:44px;height:56px;border:0;background:transparent}\n.slide{position:relative;z-index:1;opacity:0}\n.range{position:relative}\n.range svg{position:absolute;left:0;top:0;width:100%;height:56px;fill:none;stroke-width:6;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}\n.range .wave{stroke:#c4e8a8}\n.range .rest{stroke:rgba(255,255,255,.22)}\n#picker .people{display:flex;flex-wrap:wrap;gap:6px}\n#picker .people a{font-size:11px;color:#fff;text-decoration:none;padding:6px 10px;border-radius:12px;background:rgba(255,255,255,.08)}\n#picker .people a.on{background:#c4e8a8;color:#10160b}\n.held #playing.on{opacity:0}\n.shot{flex:none;border-radius:18px;overflow:hidden}\n.shot.circle{border-radius:50%}\n.gold{color:#ffe39a}\n.pale{color:#c4e8a8}\n.meter{flex:none}\n.meter i.soft{background:rgba(255,255,255,.4)}\n@media (max-width:560px){.root:not(.picking) #pick{display:none}}\n.choice{flex:none;width:100%;height:56px;border-radius:28px;background:rgba(255,255,255,.12);font-size:18px;pointer-events:auto;transition:transform .25s cubic-bezier(.22,1,.36,1),background .25s}\n.choice:active{transform:scale(.97)}\n.choice.sel{background:#c4e8a8;color:#10160b}\n.range{flex:none;width:100%;height:56px;margin:24px 0 16px;touch-action:none;pointer-events:auto}\n.root.light .shade{opacity:0}\n.root.light .round{background:rgba(16,22,11,.09)}\n.root.light .round svg{stroke:#10160b}\n.root.light #brand{color:#10160b}\n.root.light #brand svg{fill:#10160b}\n.root.light .dot{background:rgba(16,22,11,.2)}\n.root.light .dot i{background:#10160b}\n.root.light #playing{color:#10160b}\n.root.light #playing i{color:rgba(16,22,11,.6)}\n.shade,.round svg,#brand,#brand svg{transition:opacity .4s,stroke .4s,fill .4s,color .4s,transform .5s cubic-bezier(.2,.8,.2,1)}\n.final{position:absolute;left:0;top:calc(0px - var(--dy,0px));width:413px;height:calc(747px + var(--dy,0px) * 3);background:#0c0c0c}\n.final-hero{position:absolute;left:0;top:calc(0px - var(--dy,0px));width:413px;height:calc(340px + var(--dy,0px))}\n.final-hero img{width:100%;height:100%;object-fit:cover;display:block}\n.final-hero::after{content:'';position:absolute;inset:0 0 -3px;background:linear-gradient(rgba(12,12,12,.6),transparent 45%,transparent 55%,#0c0c0c calc(100% - 3px))}\n.sleeve{position:absolute;left:40px;top:124px;width:240px;height:162px;border-radius:22px;overflow:hidden;background:#1b221c;color:#fff;z-index:8}\n.sleeve canvas{position:absolute;inset:0;width:100%;height:100%}\n.sleeve .name{position:absolute;left:22px;top:20px;font-size:28px;line-height:34px}\n.sleeve .note{position:absolute;left:22px;top:54px;font-size:13px;line-height:18px;color:rgba(255,255,255,.6)}\n.sleeve .fill{position:absolute;left:0;bottom:0;height:3px;width:100%;background:#10160b;transform-origin:0 50%;transform:scaleX(0)}\n.shade-cover{position:absolute;inset:0;background:#000;border-radius:inherit}\n\n#brand .mark{display:flex;align-items:baseline;gap:.4em;font-size:17px;line-height:20px;letter-spacing:-.02em}\n#brand svg{flex:none;width:auto;height:.712em}\n.sheet{position:absolute;left:24px;width:365px;top:calc(84px + var(--safe-t,0px) - var(--dy,0px));bottom:calc(76px + var(--safe-b,0px) - var(--below,0px));display:flex;flex-direction:column;align-items:flex-start;text-align:left;pointer-events:none}\n.sheet > *{flex:none;max-width:100%}\n.sheet > .foot{margin-top:auto}\n.sheet > .foot.gap{padding-top:16px}\n.box{pointer-events:none}\n.shade{z-index:0}\n.sheet button,.sheet .hit{pointer-events:auto}\n.t{white-space:nowrap}\n.t-title{width:100%;white-space:normal;text-wrap:balance;font-size:33px;line-height:39px}\n.t-title.long{font-size:31px;line-height:37px}\n.t-body{font-size:22px;line-height:28px}\n.t-big{font-size:64px;line-height:1.04;letter-spacing:-.035em}\n.t-unit{font-size:44px;line-height:48px;letter-spacing:-.03em}\n.t-hero{font-size:236px;line-height:.86;letter-spacing:-.05em}\n.t-note,#playing i,.pair .dim,.sleeve .note{font-family:\"LS\",\"LM\",-apple-system,system-ui,sans-serif;font-weight:400;font-synthesis:none;letter-spacing:0}\n#view .dim,#view .t-note,#view .t-note.dim,#playing i{font-family:\"LV\",\"LM\",system-ui,sans-serif}\n.t-note{font-size:17px;line-height:24px;white-space:normal;text-wrap:pretty}\n#playing i{font-size:11px}\n.sheet > .under{align-self:center;text-align:center;text-wrap:balance}\n.sheet > .t-body.under{margin-left:0!important}\n.t-title.dim{font-family:\"LX\",-apple-system,system-ui,sans-serif!important;letter-spacing:-.025em!important}\n.ellipsis{width:100%;overflow:hidden;text-overflow:ellipsis}\n.whole{white-space:nowrap}\n.steady{min-height:117px}\n.cover{position:relative;width:365px;height:214px;border-radius:24px;overflow:hidden;background:#151c14}\n.cover.square{height:365px}\n.skyline{width:365px;height:206px}\n.crate{position:absolute;left:76.5px;top:346px;width:260px;height:260px;touch-action:none;cursor:grab}\n.record{width:100%;height:100%;border-radius:18px;overflow:hidden}\n.mix{position:absolute;left:0;top:0;z-index:9;overflow:hidden;background:#0b0b0b}\n.mix canvas{display:block;width:100%;height:100%}\n.stack{position:relative;width:365px;height:365px}\n.cover canvas{position:absolute;inset:0;width:100%;height:100%}\n.sheet > .choice.gap-m{margin-top:12px}\n.wall{position:absolute;left:24px;top:234px;width:365px;height:424px;border-radius:24px;overflow:hidden;touch-action:none;background:#151c14}\n.wall canvas{position:absolute;inset:0;width:100%;height:100%}\n.gap-s{margin-top:8px}\n.gap-cta{margin-top:19px}\n#hint{position:absolute;right:24px;bottom:calc(27px + var(--safe-b,0px));display:flex;align-items:center;gap:7px;font-family:\"LW\",\"LS\",system-ui,sans-serif;font-size:13.5px;line-height:20px;letter-spacing:-.005em;color:rgba(255,255,255,.6);white-space:nowrap;pointer-events:none;z-index:10;opacity:0;transition:opacity .3s}\n.opening #hint{opacity:1;transition:opacity .6s .5s}\n.held #hint{opacity:0;transition:opacity .25s}\n#brand{bottom:calc(28px + var(--safe-b,0px))}\n#dots{left:auto;right:24px;width:auto;bottom:calc(34px + var(--safe-b,0px));transition:opacity .5s .2s}\n.opening #dots{opacity:0;transition:opacity .25s}\n#hint svg{flex:none;width:15px;height:15px;margin-top:-1px;color:#fff;opacity:.6}\n.gap{margin-top:16px}\n.gap-m{margin-top:24px}\n.gap-l{margin-top:28px}\n.shot.grow{flex:0 1 365px;min-height:0;aspect-ratio:1;border-radius:20px}\n.shot.grow.circle{border-radius:50%}\n.row{width:100%;margin-top:26px}\n.pair{display:flex;justify-content:space-between;align-items:baseline;gap:16px;font-size:26px;line-height:32px;margin-bottom:10px}\n.pair span:first-child{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#view .pair .dim{font:inherit;color:#fff}\n.row .meter{height:36px;border-radius:18px}\n.row .meter i{border-radius:18px}\n.row .meter i.soft{background:rgba(255,255,255,.55)}\n.cover.tall{height:290px}\n.cross{display:block;width:365px;height:316px;overflow:visible}\n.cross path{fill:none;stroke-width:7;stroke-linecap:round;stroke-dasharray:1}\n.cross path.fell{stroke:rgba(255,255,255,.4)}\n.cross path.rose{stroke:#c4e8a8}\n.cross circle.fell{fill:#b9bdb8}\n.cross circle.rose{fill:#c4e8a8}\n.cross text{fill:#fff;font-size:30px;letter-spacing:-.02em}\n.cross text.pale{fill:#c4e8a8}\n.cross text.name{font:17px LV,system-ui}\n.cross text.when{font:17px LV,system-ui;fill:rgba(255,255,255,.72)}\n.cross .end text{text-anchor:end}\n.choice{width:100%;height:52px;border-radius:26px;font-size:17px;letter-spacing:-.01em}\n.choice + .choice{margin-top:8px}\n.cta{width:100%;height:52px;border-radius:26px;font-size:17px;letter-spacing:-.01em}\n.sheet > .range{display:flex;align-items:center;width:100%;height:48px;margin:12px 0;cursor:grab}\n.range .slide{position:absolute;inset:0;height:100%;pointer-events:none}\n.groove{display:block;width:100%;height:28px;border-radius:14px;background:rgba(255,255,255,.16);overflow:hidden}\n.groove i{position:relative;display:block;height:100%;border-radius:14px;background:#fff}\n.groove i::after{content:'';position:absolute;right:12px;top:8px;width:4px;height:12px;border-radius:2px;background:rgba(16,22,11,.32)}\n.range:focus-within .groove{outline:2px solid rgba(255,255,255,.4);outline-offset:3px}\n.range:active{cursor:grabbing}\n.counter{position:relative;width:100%;height:92px;font-size:124px;line-height:1}\n.counter .reel{position:absolute;left:50%;bottom:-.12em;transform-origin:50% 88%;transform:translateX(-50%);transition:transform .16s cubic-bezier(.22,1,.36,1)}\n.reel{display:inline-flex;justify-content:center;white-space:nowrap}\n.slot{position:relative;display:block;flex:none;height:1em;transition:width .16s cubic-bezier(.22,1,.36,1),opacity .12s}\n.slot b{position:absolute;inset:0;display:flex;justify-content:center;line-height:1em;font-weight:inherit}\n.gap-slot{display:block;flex:none;transition:width .16s cubic-bezier(.22,1,.36,1)}\n.spent{display:flex;align-items:flex-start;white-space:pre}\n.spent .switcher,.spent .slot,.spent .slot b{height:24px;line-height:24px}\n.switcher{position:relative;display:inline-block;height:1.35em;white-space:pre;transition:width .16s cubic-bezier(.22,1,.36,1)}\n.state{position:absolute;left:0;top:0;width:max-content}\n.t-body.switcher{height:28px}\n.t-body.switcher .state{left:50%;transform:translateX(-50%)}\n.faint{font-family:\"LV\",\"LX\",system-ui,sans-serif;color:rgba(255,255,255,.5);font-synthesis:none}\n.swap{display:flex;align-items:center;gap:10px;font-size:22px;line-height:28px}\n.swap .faded{opacity:.6}\n.lead{position:absolute;left:174px;width:215px;display:flex;flex-direction:column;justify-content:center;pointer-events:none}\n.lead .name{font-size:24px;line-height:27px;letter-spacing:-.02em;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:break-word}\n.lead .t-note{font-size:17px;line-height:22px;margin-top:6px}\n.track{position:absolute;left:0;width:413px}\n.track .name,.track .who{position:absolute;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.track .name{font-size:17px;line-height:22px;letter-spacing:-.01em}\n.track .who{font-size:15px;line-height:20px}\n.track .place{position:absolute;right:24px;font-size:17px;line-height:22px;color:rgba(255,255,255,.72)}\n.fl{position:absolute;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.fl-title{font-size:36px;line-height:44px;letter-spacing:-.03em}\n.fl-sub{font-size:14px;line-height:20px;color:rgba(255,255,255,.72)}\n.fl-label{font-size:13px;line-height:18px;color:rgba(255,255,255,.6)}\n.fl-item{display:flex;width:172px;font-size:13px;line-height:24px}\n.fl-item i{flex:none;width:18px;font-style:normal;color:rgba(255,255,255,.6)}\n.fl-item span{overflow:hidden;text-overflow:ellipsis}\n.fl-thumb{display:flex;align-items:center;gap:10px;width:172px;height:36px}\n.fl-thumb div{flex:none;width:36px;height:36px;border-radius:9px;overflow:hidden}\n.fl-thumb div.face{border-radius:50%}\n.fl-thumb img{width:100%;height:100%;object-fit:cover;display:block}\n.fl-thumb span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:normal;font-size:13px;line-height:16px}\n.fl-total{display:flex;align-items:baseline;gap:10px}\n.fl-total b{font-weight:400;font-size:40px;line-height:48px;letter-spacing:-.035em;color:#c4e8a8}\n.fl-total span{font-size:13px;line-height:20px;color:rgba(255,255,255,.72)}\n.act{position:absolute;top:623px;width:178px;height:48px;border-radius:24px;font-size:16px;letter-spacing:-.01em;background:rgba(255,255,255,.12);color:#fff;transition:transform .25s cubic-bezier(.22,1,.36,1)}\n.act:active{transform:scale(.96)}\n.act.sel{background:#c4e8a8;color:#10160b}\n.ph{position:relative;display:block;width:100%;height:100%;border-radius:inherit;overflow:hidden}\n.ph::before{content:'';position:absolute;inset:0;background:#3a3d3a;animation:ph .8s ease-in-out infinite alternate}\n.ph .pic{position:relative;opacity:0;transition:opacity .35s ease-out}\n.ph .pic.haze{position:absolute}\n.ph.in .pic{opacity:1}\n.ph.in::before{animation:none;opacity:0;transition:opacity .35s ease-out}\n.root.light .ph::before{background:#c3cdbd}\n.mix.wait canvas{animation:ph .8s ease-in-out infinite alternate}\n#playing .ph{width:34px;height:34px;border-radius:8px;flex:none}\n.tag{display:inline-block;flex:none;width:1.15em;height:1.15em;margin-right:.4em;border-radius:.26em;vertical-align:-.2em;overflow:hidden}\n.tag.face{border-radius:50%}\n.fl-item{align-items:center}\n.fl-item .tag{transform:translateY(-.08em)}\n@keyframes ph{from{opacity:1}to{opacity:.45}}\n@media (prefers-reduced-motion:reduce){.ph::before,.mix.wait canvas{animation:none}}\n\n.card #playing{height:38px}"
export const MARKUP = "<canvas id=\"ambient\" width=\"40\" height=\"40\"></canvas>\n<div id=\"stage\">\n<canvas id=\"bg\"></canvas>\n<div class=\"shade\"></div>\n<div id=\"view\"></div>\n<div id=\"brand\" class=\"x\"><div class=\"mark\"><svg width=\"20\" height=\"16\" viewBox=\"24 644 20 16\" fill=\"#fff\"><path d=\"M25.5164 644C24.6789 644 24 644.701 24 645.566V656.894C24 658.094 25.2523 658.848 26.2632 658.257L30.5986 655.724C31.6094 655.133 32.8618 655.887 32.8618 657.087V658.434C32.8618 659.299 33.5407 660 34.3782 660H42.4836C43.3211 660 44 659.299 44 658.434V656.336C44 655.471 43.3211 654.77 42.4836 654.77H39.4178C38.5804 654.77 37.9014 654.068 37.9014 653.203V648.139C37.9014 646.939 36.6491 646.185 35.6383 646.776L31.3029 649.309C30.292 649.9 29.0397 649.146 29.0397 647.946V645.566C29.0397 644.701 28.3608 644 27.5233 644H25.5164Z\"/></svg>Liner Wrapped</div></div>\n<button class=\"round\" id=\"close\" aria-label=\"Закрыть\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M18 6 6 18M6 6l12 12\"/></svg></button>\n<button class=\"round\" id=\"share\" aria-label=\"Поделиться\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12.5 5.5001L12.5 8.4629C12.5 8.7219 12.3023 8.938 12.0444 8.9609C7.3375 9.3805 3.5668 13.0376 3.0035 17.7295C3.0011 17.7493 2.9999 17.7692 2.9999 17.7891C2.9999 18.0652 3.2238 18.2891 3.4999 18.2891C3.624 18.2891 3.7436 18.243 3.8356 18.1597C6.0425 16.1608 8.9138 15.0538 11.8914 15.0538C11.9291 15.0538 11.9669 15.0539 12.0047 15.0543C12.279 15.0569 12.5 15.28 12.5 15.5543L12.5 18.4999C12.5 18.7761 12.7239 18.9999 13 18.9999C13.1172 18.9999 13.2307 18.9587 13.3206 18.8836L20.6411 12.7674C20.8685 12.5774 20.9999 12.2963 20.9999 12C20.9999 11.7037 20.8685 11.4226 20.6411 11.2326L13.3206 5.1164C13.2307 5.0413 13.1172 5.0001 13 5.0001C12.7239 5.0001 12.5 5.2239 12.5 5.5001Z\"/></svg></button>\n<button class=\"round\" id=\"mute\" aria-label=\"Выключить звук\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M2 10C2 9.447715 2.447715 9 3 9L5.477658 9C5.804909 9 6.111453 8.839879 6.298408 8.571288L9.17925 4.432477C9.738582 3.628903 11 4.024692 11 5.003764L11 18.996236C11 19.975308 9.738582 20.371097 9.17925 19.567523L6.298408 15.428712C6.111453 15.160121 5.804909 15 5.477658 15L3 15C2.447715 15 2 14.552285 2 14Z\"/><path class=\"waves\" d=\"M15.80444 6.909091C17.205764 8.231561 18 10.073179 18 12C18 13.926821 17.205764 15.768439 15.80444 17.090909M18.549834 4C20.751915 6.078168 22 8.972139 22 12C22 15.027861 20.751915 17.921832 18.549834 20\"/><path class=\"cross\" d=\"M16 9L22 15M22 9L16 15\"/></svg></button>\n<div id=\"dots\"></div>\n<div id=\"toast\"></div>\n</div>\n"
export const FONTS = {"LX": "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Sp7gyEkF3txmqSHgogaf+XLNjJga+XMUasimFJuQCw3xVbB34/jfhyP8b53XIDysISD0DYmabmhpGnRU2dT6CnAlaAJuBDeD28BdwEgz++bL4K+2VZwWedaksMslPf8WJT317N0sKznPJ+8NLsn5LSn0of5NofSwfvBFaJuwTsi1b/4gylP3HfJeEf7Ox13nIfatWWKySCLmgND3KrpNB9j0ZsGHSaHxnx5Wxk40Oeixn530qjP2l0+/+CO4NNiyYZkQcHHpId5+T5Th7Vzj3ep0tVebEOWz+cwIU3mRCg3QqkJ/NxIcYcI+Do0yfUBsPW5Qylmdhz30HpLfj+T3I/n9SH4/kt+P5EdzgPL6WyRQASTjP1RUeVineVineVineVineVineVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVineVineVineVineVineVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVinBVineVineVineVineVineVineVineVineVineVineVinBVineVinBVinBVinBVinBWi/HWi/HWi/HWi+XDRfHpovD82XK/rTqs8AelQMBIPAYJ4N4b1U2nAs52lgPO9OJv5bHGdzPZfj+6DEa6x+Q9m84d+kQS9yyW09YnwFuBI0AU3BjeBmcBtoD+4C94nQmkbxOtTmh9r8UJsfavNDbX6ozQ/l+KEcP5Tjh3L8UI6fXvXTq3561U+v+ulVP73qp1f99KqfXvXTq3561B+7bgaO6s39PuBJdRr7ZTv2y3bsl+3YL9tjenUw8TSXjeWYBjSnTQDIMnq1gF4N0Kt+N9f9R3r212rdsqAcKA/OAxVAMqgIKoHK4HxQBVQFQd+iOqgBaoJaoDaIt8o1SB2XWAppHEUlV4HmLkq5BSC35B8s1dwO9FxiO0s9f3JRj9Sr1cQ90JAPGvJBQz5oyAcN+aAhHzTkg4Z80JAPGvJBQ3o9lg8a8kFDPmjIBw35oCEfNOSDhnzQkA8a8kFDPqSAFyngRQp4yckHDe2FhvZBQ/ugob3Q0E5oaCc0tBMa2lmEZPBZOvJBRz6kwtfQz14x1UiGr6Ehn9BfKc7l/H2gpXcZNEACSARVseg86Ixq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", "LM": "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", "LS": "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", "LW": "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", "LV": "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"}
export function createStory(ENV) {
const IMG = {}
const STRINGS = {}

STRINGS.de = {
  months_since: { 9: 'seit September', 10: 'seit Oktober', 11: 'seit November', 12: 'seit Dezember' },
  unknown_artist: 'Unbekannter Artist', untitled: 'Ohne Titel',
  intro_title: 'Dein {year}', intro_partial: 'Na ja, fast: {since} bis jetzt', intro_full: 'Etwas wird dich überraschen', intro_sound: 'Besser mit Ton', intro_go: 'Auspacken',
  since_q: 'Ein Jahr?', since_almost: 'Na ja… fast.', since_late: ['Du bist seit dem {date} da,', 'also zählen wir ab dann.'],
  since_count: { one: ['Wir zählen {since},', 'also {n} Monat, kein Jahr.'], other: ['Wir zählen {since},', 'also {n} Monate, kein Jahr.'] },
  since_what: 'Aber was für welche.',
  rank_og: 'Von Anfang an', rank_early: 'Früh dabei', rank_fresh: 'Neu dabei', rank_since: 'dabei seit {date}',
  rank_before: ['Du warst schon', 'vor dem Release da'], rank_day0: ['Du kamst am Tag,', 'als wir starteten'], rank_when: 'Als du kamst,',
  rank_days: { one: 'waren wir erst {n} Tag alt', other: 'waren wir erst {n} Tage alt' },
  rank_months: { one: 'waren wir schon {n} Monat alt', other: 'waren wir schon {n} Monate alt' },
  scratch_hint: 'Rubbel und sieh,', scratch_top: 'deine Top {n} Artists', scratch_one: 'wer dein Artist ist',
  podium_place: 'Platz {n}', podium_minutes: { one: '{n} Minute zusammen', other: '{n} Minuten zusammen' },
  times: { one: '{n}-mal', other: '{n}-mal' },
  repeat_row: 'am Stück. {note}', repeat_low: 'Kann passieren.', repeat_mid: 'Gefällt dir wohl?', repeat_high: 'Die Nachbarn können mitsingen.',
  day_big: ['DEIN', 'TAG'], day_sub: ['Der Tag mit', 'der meisten Musik'], hours_short: '{n} Std', minutes_short: '{n} Min', day_played: 'An dem Tag lief Musik',
  unpack_title: ['Top {n}', 'Tracks'], unpack_hint: 'Zieh zum Auspacken', unpack_mix: 'Mix {year}', tracks_count: { one: '{n} Track', other: '{n} Tracks' },
  tracks_top: ['Deine Top {n}', 'Tracks'], tracks_one: ['Dein Track', 'Nummer eins'],
  sum_track: 'Track des Jahres · {artist}', sum_artist: 'Artist', sum_artists: 'Artists', sum_track_one: 'Track', sum_tracks: 'Tracks',
  minutes_since: { one: 'Minute {since}', other: 'Minuten {since}' },
  send: 'Teilen', again: 'Nochmal',
  quiet_title: 'Noch ruhig', quiet_text: ['Zu wenig Musik', 'für einen Rückblick.'], quiet_more: 'Spiel etwas, wir merken es uns.', quiet_listen: 'Anhören', quiet_restart: 'Von vorn',
  judge_light: 'Kein schlechter Start.', judge_mid: 'Läuft bei dir.', judge_high: 'Ziemlich stark.', judge_max: 'Schläfst du überhaupt?',
  guess_exact: ['Fast genau. Verdächtig.', 'Hast du mitgezählt?'], guess_near: ['Fast! Du kennst dich.', 'Sehr nah dran.'],
  guess_low: { one: 'Um das {n}-Fache zu niedrig.', other: 'Um das {n}-Fache zu niedrig.' }, guess_low_bit: 'Ganz schön bescheiden.',
  guess_high: { one: 'Um das {n}-Fache zu hoch.', other: 'Um das {n}-Fache zu hoch.' }, guess_high_bit: 'Da hast du übertrieben.',
  minutes_title: { one: 'Minute {since}', other: 'Minuten {since}' },
  guess_feel: ['Ein paar Alben', 'Ein Arbeitstag mit Musik', 'Fast ein Tag ohne Pause', 'Ein ganzes Wochenende', 'Ein Urlaub mit Kopfhörern', 'Ein Monat ohne Stille', 'Nie ohne Kopfhörer?'],
  guess_you: 'Dein Tipp: {n}', guess_ask: ['Was schätzt du,', 'wie viel du gehört hast?'], guess_aria: 'Wie viele Minuten',
  guess_unit: { one: 'Minute', other: 'Minuten' },
  guess_hours: { one: ', also {n} Stunde', other: ', also {n} Stunden' }, guess_go: 'So viel',
  could: { one: 'In {n} Minute könntest du', other: 'In {n} Minuten könntest du' },
  cmp_times: { one: 'Mal', other: 'Mal' },
  cmp_titanic: '„Titanic“ sehen', cmp_titanic_note: 'der Film dauert 3 Stunden 14 Minuten',
  cmp_potter: '„Harry Potter“ schauen', cmp_potter_note: 'alle 8 Filme dauern 19 Stunden 39 Minuten',
  cmp_friends: '„Friends“ schauen', cmp_friends_note: 'alle 10 Staffeln sind rund 87 Stunden',
  cmp_football: 'Fußball schauen', cmp_football_note: 'ein Spiel dauert 90 Minuten', cmp_football_word: { one: 'Spiel', other: 'Spiele' },
  cmp_flight: 'nach New York fliegen', cmp_flight_note: 'von London, etwa 8 Stunden',
  cmp_sleep: 'durchschlafen', cmp_sleep_note: '8 Stunden pro Nacht, ohne Wecker', cmp_sleep_word: { one: 'Nacht', other: 'Nächte' },
  cmp_war: '„Krieg und Frieden“ lesen', cmp_war_note: 'das sind etwa 33 Stunden Lesen',
  cmp_eggs: 'hart kochen', cmp_eggs_note: 'eins nach dem anderen, je 10 Minuten', cmp_eggs_word: { one: 'Ei', other: 'Eier' },
  cmp_sunrise: 'von der ISS aus sehen', cmp_sunrise_note: 'die ISS umrundet die Erde in 93 Minuten', cmp_sunrise_word: { one: 'Sonnenaufgang', other: 'Sonnenaufgänge' },
  cmp_walk: 'zu Fuß gehen', cmp_walk_note: 'ohne Pause, 5 km pro Stunde', cmp_walk_word: { one: 'Kilometer', other: 'Kilometer' },
  cmp_days: 'läuft die Musik', cmp_days_head: { one: 'Drück Play, {n} Minute lang', other: 'Drück Play, {n} Minuten lang' }, cmp_days_note: 'rund um die Uhr, ohne Schlaf und Pausen', cmp_days_word: { one: 'Tag', other: 'Tage' },
  cmp_moon: 'zum Mond und zurück fliegen', cmp_moon_note: 'die Mission Apollo 11 dauerte 8 Tage', km: '{n} km',
  romance_head: 'Deine Romanze des Jahres', romance_span: { one: 'in {n} Tag, ab {date}', other: 'in {n} Tagen, ab {date}' }, romance_silence: 'Und dann: Stille.',
  romance_ask: { one: ['{n} Tag lang hieltest du', 'an einem Track fest.', 'Wie oft lief er?'], other: ['{n} Tage lang hieltest du', 'an einem Track fest.', 'Wie oft lief er?'] },
  romance_exact: 'Du weißt alles. Noch nicht drüber weg?', romance_near: 'Fast. Gefühle ja, Zählung nein.', romance_far: 'Kurzes Gedächtnis für Verflossene.',
  skips_head: ['Passt ein Track nicht,', 'skippst du nach'], seconds: { one: 'Sekunde', other: 'Sekunden' },
  skips_note: { one: '{n} Track kam nie zum Refrain', other: '{n} Tracks kamen nie zum Refrain' },
  loyal_of: '0 von {n}', loyal_skips: 'Skips', loyal_never: 'du hast ihn nie geskippt.',
  perday_head: ['An einem Tag', 'hörst du im Schnitt'], perday_unit: { one: 'Minute', other: 'Minuten' }, perday_since: 'jeden Tag {since}', perday_year: 'jeden Tag, das ganze Jahr',
  devotion_all: 'all deiner Minuten', devotion_took: 'gingen an einen Artist.',
  part_labels: ['Nachts', 'Morgens', 'Tagsüber', 'Abends'], part_of: ['nachts', 'morgens', 'tagsüber', 'abends'],
  hour_head: ['Deine musikalischste', 'Stunde des Tages'], hour_ask: ['Wann hörst du', 'am meisten?'],
  hour_exact: 'Du kennst deinen Rhythmus.', hour_near: 'Fast. Dreh die Uhr ein wenig.', hour_night: 'Daneben. Schon mal Schlaf probiert?', hour_miss: 'Daneben. Wir wissen, wann du wirklich hörst.',
  found_head: ['Diesen Track hat dir', 'die Welle gefunden'], found_after: { one: 'Mal selbst gestartet', other: 'Mal selbst gestartet' },
  wave_asked: 'Das wolltest du am häufigsten von der Welle',
  shift_head: ['Dein Geschmack', 'ist gekippt'], shift_weeks: { one: 'vor {n} Woche', other: 'vor {n} Wochen' }, shift_before: 'Vorher', shift_after: 'Nachher',
  genres_head: ['Woraus du', 'bestehst'],
  aria_mute: 'Ton aus', aria_unmute: 'Ton an', aria_close: 'Schließen',
  toast_close: 'In der App schließt sich Wrapped hier', toast_making: 'Bild wird erstellt…', toast_saved: 'Bild gespeichert', toast_failed: 'Teilen hat nicht geklappt'
}

STRINGS.en = {
  months_since: { 9: 'since September', 10: 'since October', 11: 'since November', 12: 'since December' },
  unknown_artist: 'Unknown artist', untitled: 'Untitled',
  intro_title: 'Your {year}', intro_partial: 'Well, almost: {since} to now', intro_full: 'Something will surprise you', intro_sound: 'Better with sound', intro_go: 'Unwrap',
  since_q: 'A year?', since_almost: 'Well… almost.', since_late: ['You joined us on {date},', 'so we count from that day.'],
  since_count: { one: ['We count {since},', 'so it’s {n} month, not a year.'], other: ['We count {since},', 'so it’s {n} months, not a year.'] },
  since_what: 'But what months.',
  rank_og: 'From day one', rank_early: 'Early', rank_fresh: 'Newcomer', rank_since: 'with us since {date}',
  rank_before: ['You joined us', 'before the release'], rank_day0: ['You joined on the day', 'we opened'], rank_when: 'When you joined,',
  rank_days: { one: 'we were only {n} day old', other: 'we were only {n} days old' },
  rank_months: { one: 'we were already {n} month old', other: 'we were already {n} months old' },
  scratch_hint: 'Scratch to reveal', scratch_top: 'your top {n} artists', scratch_one: 'your artist',
  podium_place: 'No. {n}', podium_minutes: { one: '{n} minute together', other: '{n} minutes together' },
  times: { one: '{n} time', other: '{n} times' },
  repeat_row: 'in a row. {note}', repeat_low: 'It happens.', repeat_mid: 'You liked it, huh?', repeat_high: 'Neighbours know the words.',
  day_big: ['YOUR', 'DAY'], day_sub: ['The day with', 'the most music'], hours_short: '{n} h', minutes_short: '{n} min', day_played: 'That day music played for',
  unpack_title: ['Top {n}', 'tracks'], unpack_hint: 'Pull to unwrap', unpack_mix: 'Mix {year}', tracks_count: { one: '{n} track', other: '{n} tracks' },
  tracks_top: ['Your top {n}', 'tracks'], tracks_one: ['Your number one', 'track'],
  sum_track: 'track of the year · {artist}', sum_artist: 'Artist', sum_artists: 'Artists', sum_track_one: 'Track', sum_tracks: 'Tracks',
  minutes_since: { one: 'minute {since}', other: 'minutes {since}' },
  send: 'Share', again: 'Replay',
  quiet_title: 'Quiet so far', quiet_text: ['Not enough music', 'to sum up yet.'], quiet_more: 'Play something, we’ll remember it.', quiet_listen: 'Listen', quiet_restart: 'Start over',
  judge_light: 'Not a bad start.', judge_mid: 'Going strong.', judge_high: 'Very impressive.', judge_max: 'Do you even sleep?',
  guess_exact: ['Spot on. Suspicious.', 'Were you counting?'], guess_near: ['Close! You know yourself.', 'Very close.'],
  guess_low: { one: 'You guessed {n}× too low.', other: 'You guessed {n}× too low.' }, guess_low_bit: 'You were being modest.',
  guess_high: { one: 'You guessed {n}× too high.', other: 'You guessed {n}× too high.' }, guess_high_bit: 'You flattered yourself.',
  minutes_title: { one: 'Minute {since}', other: 'Minutes {since}' },
  guess_feel: ['A couple of albums', 'A workday with music', 'Almost a day non-stop', 'A whole weekend', 'A holiday in headphones', 'A month without silence', 'Headphones ever off?'],
  guess_you: 'You guessed: {n}', guess_ask: ['Guess how much', 'you played'], guess_aria: 'How many minutes',
  guess_unit: { one: 'minute', other: 'minutes' },
  guess_hours: { one: ', that’s {n} hour', other: ', that’s {n} hours' }, guess_go: 'That much',
  could: { one: 'In {n} minute you could', other: 'In {n} minutes you could' },
  cmp_times: { one: 'time', other: 'times' },
  cmp_titanic: 'watch “Titanic”', cmp_titanic_note: 'the film runs 3 hours 14 minutes',
  cmp_potter: 'rewatch “Harry Potter”', cmp_potter_note: 'all 8 films run 19 hours 39 minutes',
  cmp_friends: 'rewatch “Friends”', cmp_friends_note: 'all 10 seasons are about 87 hours',
  cmp_football: 'watch football', cmp_football_note: 'one match is 90 minutes', cmp_football_word: { one: 'match', other: 'matches' },
  cmp_flight: 'fly to New York', cmp_flight_note: 'from London, about 8 hours',
  cmp_sleep: 'sleep through', cmp_sleep_note: '8 hours a night, no alarm', cmp_sleep_word: { one: 'night', other: 'nights' },
  cmp_war: 'read “War and Peace”', cmp_war_note: 'that’s about 33 hours of reading',
  cmp_eggs: 'hard-boil', cmp_eggs_note: 'one by one, 10 minutes each', cmp_eggs_word: { one: 'egg', other: 'eggs' },
  cmp_sunrise: 'watch from the ISS', cmp_sunrise_note: 'the ISS circles Earth in 93 minutes', cmp_sunrise_word: { one: 'sunrise', other: 'sunrises' },
  cmp_walk: 'walk', cmp_walk_note: 'no breaks, 5 km an hour', cmp_walk_word: { one: 'kilometre', other: 'kilometres' },
  cmp_days: 'and the music plays', cmp_days_head: { one: 'Press play for {n} minute', other: 'Press play for {n} minutes' }, cmp_days_note: 'day and night, no sleep, no pauses', cmp_days_word: { one: 'day', other: 'days' },
  cmp_moon: 'fly to the Moon and back', cmp_moon_note: 'the Apollo 11 mission took 8 days', km: '{n} km',
  romance_head: 'Your romance of the year', romance_span: { one: 'in {n} day, from {date}', other: 'in {n} days, from {date}' }, romance_silence: 'And then silence.',
  romance_ask: { one: ['For {n} day you held on', 'to one track.', 'How many plays?'], other: ['For {n} days you held on', 'to one track.', 'How many plays?'] },
  romance_exact: 'You remember it all. Not over it?', romance_near: 'Almost. Real feelings, lost count.', romance_far: 'Short memory for your exes.',
  skips_head: ['If a track isn’t yours,', 'you skip it after'], seconds: { one: 'second', other: 'seconds' },
  skips_note: { one: '{n} track never reached the chorus', other: '{n} tracks never reached the chorus' },
  loyal_of: '0 of {n}', loyal_skips: 'skips', loyal_never: 'you never skipped it.',
  perday_head: ['On an average day', 'you listen for'], perday_unit: { one: 'minute', other: 'minutes' }, perday_since: 'every day {since}', perday_year: 'every day, all year',
  devotion_all: 'of all your minutes', devotion_took: 'went to one artist.',
  part_labels: ['Night', 'Morning', 'Afternoon', 'Evening'], part_of: ['night', 'morning', 'afternoon', 'evening'],
  hour_head: ['Your most musical', 'hour of the day'], hour_ask: ['When do you', 'listen the most?'],
  hour_exact: 'You know your routine.', hour_near: 'Close. Shift it a little.', hour_night: 'Nope. Ever tried sleeping?', hour_miss: 'Nope. We saw when you really listen.',
  found_head: ['My Wave found', 'this track for you'], found_after: { one: 'time you played it yourself', other: 'times you played it yourself' },
  wave_asked: 'What you asked the Wave for most',
  shift_head: ['Your taste', 'flipped'], shift_weeks: { one: '{n} week ago', other: '{n} weeks ago' }, shift_before: 'Before', shift_after: 'After',
  genres_head: ['What you are', 'made of'],
  aria_mute: 'Mute', aria_unmute: 'Unmute', aria_close: 'Close',
  toast_close: 'Wrapped closes here in the app', toast_making: 'Making the picture…', toast_saved: 'Picture saved', toast_failed: 'Couldn’t share'
}

STRINGS.es = {
  months_since: { 9: 'desde septiembre', 10: 'desde octubre', 11: 'desde noviembre', 12: 'desde diciembre' },
  unknown_artist: 'Artista desconocido', untitled: 'Sin título',
  intro_title: 'Tu {year}', intro_partial: 'Bueno, casi: {since} hasta hoy', intro_full: 'Algo te va a sorprender', intro_sound: 'Mejor con sonido', intro_go: 'Abrir',
  since_q: '¿Un año?', since_almost: 'Bueno… casi.', since_late: ['Estás desde el {date},', 'así que contamos desde ahí.'],
  since_count: { one: ['Contamos {since},', 'así que es {n} mes, no un año.'], other: ['Contamos {since},', 'así que son {n} meses, no un año.'] },
  since_what: 'Pero vaya meses.',
  rank_og: 'Desde el principio', rank_early: 'Vanguardia', rank_fresh: 'Cara nueva', rank_since: 'con nosotros desde el {date}',
  rank_before: ['Llegaste antes', 'del lanzamiento'], rank_day0: ['Llegaste el día', 'en que abrimos'], rank_when: 'Cuando llegaste,',
  rank_days: { one: 'teníamos solo {n} día', other: 'teníamos solo {n} días' },
  rank_months: { one: 'ya teníamos {n} mes', other: 'ya teníamos {n} meses' },
  scratch_hint: 'Rasca para descubrir', scratch_top: 'tu top {n} de artistas', scratch_one: 'a tu artista',
  podium_place: 'Puesto {n}', podium_minutes: { one: '{n} minuto contigo', other: '{n} minutos contigo' },
  times: { one: '{n} vez', other: '{n} veces' },
  repeat_row: 'seguidas. {note}', repeat_low: 'Te enganchó.', repeat_mid: 'Te gustó, ¿no?', repeat_high: 'Tus vecinos ya se la saben.',
  day_big: ['TU', 'DÍA'], day_sub: ['El día con', 'más música'], hours_short: '{n} h', minutes_short: '{n} min', day_played: 'Ese día la música sonó',
  unpack_title: ['Top {n}', 'canciones'], unpack_hint: 'Tira para abrir', unpack_mix: 'Mix {year}', tracks_count: { one: '{n} canción', other: '{n} canciones' },
  tracks_top: ['Tu top {n}', 'de canciones'], tracks_one: ['Tu canción', 'número uno'],
  sum_track: 'canción del año · {artist}', sum_artist: 'Artista', sum_artists: 'Artistas', sum_track_one: 'Canción', sum_tracks: 'Canciones',
  minutes_since: { one: 'minuto {since}', other: 'minutos {since}' },
  send: 'Compartir', again: 'Otra vez',
  quiet_title: 'Aún en silencio', quiet_text: ['Poca música todavía', 'para hacer balance.'], quiet_more: 'Pon algo, lo recordaremos.', quiet_listen: 'Escuchar', quiet_restart: 'Desde el inicio',
  judge_light: 'Buen comienzo.', judge_mid: 'Vas con paso firme.', judge_high: 'Nada mal.', judge_max: '¿Tú duermes?',
  guess_exact: ['Casi exacto. Sospechoso.', '¿Los contaste?'], guess_near: ['¡Casi! Te conoces.', 'Muy cerca.'],
  guess_low: { one: 'En realidad, {n} vez más.', other: 'En realidad, {n} veces más.' }, guess_low_bit: 'Cuánta modestia.',
  guess_high: { one: 'En realidad, {n} vez menos.', other: 'En realidad, {n} veces menos.' }, guess_high_bit: 'Te echaste flores.',
  minutes_title: { one: 'Minuto {since}', other: 'Minutos {since}' },
  guess_feel: ['Un par de álbumes', 'Una jornada con música', 'Casi un día sin pausa', 'Un fin de semana entero', 'Vacaciones con cascos', 'Un mes sin silencio', '¿Te quitas los cascos?'],
  guess_you: 'Dijiste: {n}', guess_ask: ['¿Cuánto crees', 'que has escuchado?'], guess_aria: 'Cuántos minutos',
  guess_unit: { one: 'minuto', other: 'minutos' },
  guess_hours: { one: ', o sea {n} hora', other: ', o sea {n} horas' }, guess_go: 'Esto',
  could: { one: 'En {n} minuto podrías', other: 'En {n} minutos podrías' },
  cmp_times: { one: 'vez', other: 'veces' },
  cmp_titanic: 'ver «Titanic»', cmp_titanic_note: 'la película dura 3 horas y 14 minutos',
  cmp_potter: 'ver «Harry Potter»', cmp_potter_note: 'las 8 películas duran 19 horas y 39 minutos',
  cmp_friends: 'volver a ver «Friends»', cmp_friends_note: 'las 10 temporadas son unas 87 horas',
  cmp_football: 'ver fútbol', cmp_football_note: 'un partido dura 90 minutos', cmp_football_word: { one: 'partido', other: 'partidos' },
  cmp_flight: 'volar a Nueva York', cmp_flight_note: 'desde Londres, unas 8 horas',
  cmp_sleep: 'dormir de un tirón', cmp_sleep_note: '8 horas por noche, sin despertador', cmp_sleep_word: { one: 'noche', other: 'noches' },
  cmp_war: 'leer «Guerra y paz»', cmp_war_note: 'son unas 33 horas de lectura',
  cmp_eggs: 'cocer', cmp_eggs_note: 'de uno en uno, 10 minutos cada uno', cmp_eggs_word: { one: 'huevo', other: 'huevos' },
  cmp_sunrise: 'ver desde la EEI', cmp_sunrise_note: 'la EEI rodea la Tierra en 93 minutos', cmp_sunrise_word: { one: 'amanecer', other: 'amaneceres' },
  cmp_walk: 'caminar', cmp_walk_note: 'sin parar, a 5 km por hora', cmp_walk_word: { one: 'kilómetro', other: 'kilómetros' },
  cmp_days: 'y la música sonará', cmp_days_head: { one: 'Dale al play {n} minuto', other: 'Dale al play {n} minutos' }, cmp_days_note: 'día y noche, sin dormir ni pausas', cmp_days_word: { one: 'día', other: 'días' },
  cmp_moon: 'ir a la Luna y volver', cmp_moon_note: 'la misión Apolo 11 duró 8 días', km: '{n} km',
  romance_head: 'Tu romance del año', romance_span: { one: 'en {n} día, desde el {date}', other: 'en {n} días, desde el {date}' }, romance_silence: 'Y luego, silencio.',
  romance_ask: { one: ['{n} día sin soltar', 'una canción.', '¿Cuántas veces sonó?'], other: ['{n} días sin soltar', 'una canción.', '¿Cuántas veces sonó?'] },
  romance_exact: 'Lo recuerdas todo. ¿Aún te duele?', romance_near: 'Casi. Hubo amor, se perdió la cuenta.', romance_far: 'Poca memoria para tus ex.',
  skips_head: ['Si no es lo tuyo,', 'la saltas a los'], seconds: { one: 'segundo', other: 'segundos' },
  skips_note: { one: '{n} canción no llegó al estribillo', other: '{n} canciones no llegaron al estribillo' },
  loyal_of: '0 de {n}', loyal_skips: 'saltos', loyal_never: 'no la saltaste nunca.',
  perday_head: ['Un día normal', 'escuchas'], perday_unit: { one: 'minuto', other: 'minutos' }, perday_since: 'cada día {since}', perday_year: 'cada día, todo el año',
  devotion_all: 'de todos tus minutos', devotion_took: 'fueron para un artista.',
  part_labels: ['De madrugada', 'Por la mañana', 'A mediodía', 'Tarde-noche'], part_of: ['de la madrugada', 'de la mañana', 'del mediodía', 'tarde-noche'],
  hour_head: ['Tu hora', 'más musical'], hour_ask: ['¿Cuándo escuchas', 'más?'],
  hour_exact: 'Conoces tu rutina.', hour_near: 'Casi. Mueve un poco el reloj.', hour_night: 'No. ¿Has probado a dormir?', hour_miss: 'No. Vimos cuándo escuchas de verdad.',
  found_head: ['Esta canción', 'te la encontró la Ola'], found_after: { one: 'vez la pusiste tú', other: 'veces la pusiste tú' },
  wave_asked: 'Lo que más le pediste a la Ola',
  shift_head: ['Tu gusto', 'dio un giro'], shift_weeks: { one: 'hace {n} semana', other: 'hace {n} semanas' }, shift_before: 'Antes', shift_after: 'Después',
  genres_head: ['De qué está hecha', 'tu música'],
  aria_mute: 'Silenciar', aria_unmute: 'Activar sonido', aria_close: 'Cerrar',
  toast_close: 'En la app, Wrapped se cierra aquí', toast_making: 'Creando la imagen…', toast_saved: 'Imagen guardada', toast_failed: 'No se pudo compartir'
}

STRINGS.fr = {
  months_since: { 9: 'depuis septembre', 10: 'depuis octobre', 11: 'depuis novembre', 12: 'depuis décembre' },
  unknown_artist: 'Artiste inconnu', untitled: 'Sans titre',
  intro_title: 'Ton {year}', intro_partial: 'Enfin presque : {since} à aujourd’hui', intro_full: 'Des surprises t’attendent', intro_sound: 'Mieux avec le son', intro_go: 'Ouvrir',
  since_q: 'Un an ?', since_almost: 'Enfin… presque.', since_late: ['Tu es là depuis le {date},', 'on compte à partir de là.'],
  since_count: { one: ['On compte {since},', 'ça fait {n} mois, pas un an.'], other: ['On compte {since},', 'ça fait {n} mois, pas un an.'] },
  since_what: 'Mais quels mois.',
  rank_og: 'Depuis le début', rank_early: 'Avant-garde', rank_fresh: 'Nouvelle tête', rank_since: 'avec nous depuis le {date}',
  rank_before: ['Tu étais là', 'avant la sortie'], rank_day0: ['Tu es là depuis le jour', 'de l’ouverture'], rank_when: 'À ton arrivée,',
  rank_days: { one: 'on avait à peine {n} jour', other: 'on avait à peine {n} jours' },
  rank_months: { one: 'on avait déjà {n} mois', other: 'on avait déjà {n} mois' },
  scratch_hint: 'Gratte pour découvrir', scratch_top: 'ton top {n} artistes', scratch_one: 'ton artiste',
  podium_place: 'N° {n}', podium_minutes: { one: '{n} minute ensemble', other: '{n} minutes ensemble' },
  times: { one: '{n} fois', other: '{n} fois' },
  repeat_row: 'd’affilée. {note}', repeat_low: 'Ça arrive.', repeat_mid: 'Il t’a plu, non ?', repeat_high: 'Les voisins le connaissent.',
  day_big: ['TA', 'JOURNÉE'], day_sub: ['Le jour avec', 'le plus de musique'], hours_short: '{n} h', minutes_short: '{n} min', day_played: 'Ce jour-là, la musique a joué',
  unpack_title: ['Top {n}', 'titres'], unpack_hint: 'Tire pour ouvrir', unpack_mix: 'Mix {year}', tracks_count: { one: '{n} titre', other: '{n} titres' },
  tracks_top: ['Ton top {n}', 'titres'], tracks_one: ['Ton titre', 'numéro un'],
  sum_track: 'titre de l’année · {artist}', sum_artist: 'Artiste', sum_artists: 'Artistes', sum_track_one: 'Titre', sum_tracks: 'Titres',
  minutes_since: { one: 'minute {since}', other: 'minutes {since}' },
  send: 'Partager', again: 'Revoir',
  quiet_title: 'C’est calme', quiet_text: ['Pas assez de musique', 'pour un bilan.'], quiet_more: 'Lance un titre, on s’en souviendra.', quiet_listen: 'Écouter', quiet_restart: 'Au début',
  judge_light: 'Pas mal pour un début.', judge_mid: 'Belle allure.', judge_high: 'Très fort.', judge_max: 'Tu dors, parfois ?',
  guess_exact: ['Presque pile. Suspect.', 'Tu as compté ?'], guess_near: ['Presque ! Tu te connais.', 'Tout près.'],
  guess_low: { one: 'C’était {n} fois plus.', other: 'C’était {n} fois plus.' }, guess_low_bit: 'Tu as été modeste.',
  guess_high: { one: 'C’était {n} fois moins.', other: 'C’était {n} fois moins.' }, guess_high_bit: 'Tu as vu un peu grand.',
  minutes_title: { one: 'Minute {since}', other: 'Minutes {since}' },
  guess_feel: ['Quelques albums', 'Une journée de travail', 'Presque un jour entier', 'Un week-end entier', 'Des vacances au casque', 'Un mois sans silence', 'Tu enlèves ton casque ?'],
  guess_you: 'Tu pensais : {n}', guess_ask: ['À ton avis,', 'tu as écouté combien ?'], guess_aria: 'Combien de minutes',
  guess_unit: { one: 'minute', other: 'minutes' },
  guess_hours: { one: ', soit {n} heure', other: ', soit {n} heures' }, guess_go: 'Autant',
  could: { one: 'En {n} minute, tu pourrais', other: 'En {n} minutes, tu pourrais' },
  cmp_times: { one: 'fois', other: 'fois' },
  cmp_titanic: 'voir « Titanic »', cmp_titanic_note: 'le film dure 3 h 14',
  cmp_potter: 'revoir « Harry Potter »', cmp_potter_note: 'les 8 films durent 19 h 39',
  cmp_friends: 'revoir « Friends »', cmp_friends_note: 'les 10 saisons font environ 87 heures',
  cmp_football: 'regarder du foot', cmp_football_note: 'un match dure 90 minutes', cmp_football_word: { one: 'match', other: 'matchs' },
  cmp_flight: 'voler jusqu’à New York', cmp_flight_note: 'depuis Londres, environ 8 heures',
  cmp_sleep: 'dormir', cmp_sleep_note: '8 heures par nuit, sans réveil', cmp_sleep_word: { one: 'nuit entière', other: 'nuits entières' },
  cmp_war: 'lire « Guerre et Paix »', cmp_war_note: 'soit environ 33 heures de lecture',
  cmp_eggs: 'faire cuire', cmp_eggs_note: 'un par un, 10 minutes chacun', cmp_eggs_word: { one: 'œuf dur', other: 'œufs durs' },
  cmp_sunrise: 'voir depuis l’ISS', cmp_sunrise_note: 'l’ISS fait le tour de la Terre en 93 min', cmp_sunrise_word: { one: 'lever de soleil', other: 'levers de soleil' },
  cmp_walk: 'marcher', cmp_walk_note: 'sans pause, à 5 km/h', cmp_walk_word: { one: 'kilomètre', other: 'kilomètres' },
  cmp_days: 'la musique jouera', cmp_days_head: { one: 'Lance {n} minute de son,', other: 'Lance {n} minutes de son,' }, cmp_days_note: 'jour et nuit, sans dormir ni pause', cmp_days_word: { one: 'jour', other: 'jours' },
  cmp_moon: 'aller sur la Lune et revenir', cmp_moon_note: 'la mission Apollo 11 a duré 8 jours', km: '{n} km',
  romance_head: 'Ta romance de l’année', romance_span: { one: 'en {n} jour, dès le {date}', other: 'en {n} jours, dès le {date}' }, romance_silence: 'Puis plus rien.',
  romance_ask: { one: ['{n} jour sans lâcher', 'un titre.', 'Combien d’écoutes ?'], other: ['{n} jours sans lâcher', 'un titre.', 'Combien d’écoutes ?'] },
  romance_exact: 'Tu te souviens de tout. Ça fait encore mal ?', romance_near: 'Presque. L’amour oui, le compte non.', romance_far: 'Tu oublies vite tes ex.',
  skips_head: ['Si un titre ne te va pas,', 'tu le passes après'], seconds: { one: 'seconde', other: 'secondes' },
  skips_note: { one: '{n} titre n’a pas atteint le refrain', other: '{n} titres n’ont pas atteint le refrain' },
  loyal_of: '0 sur {n}', loyal_skips: 'passés', loyal_never: 'tu ne l’as jamais passé.',
  perday_head: ['En moyenne par jour,', 'tu écoutes'], perday_unit: { one: 'minute', other: 'minutes' }, perday_since: 'chaque jour {since}', perday_year: 'chaque jour, toute l’année',
  devotion_all: 'de toutes tes minutes', devotion_took: 'pour un seul artiste.',
  part_labels: ['La nuit', 'Le matin', 'L’après-midi', 'Le soir'], part_of: ['la nuit', 'le matin', 'l’après-midi', 'le soir'],
  hour_head: ['Ton heure', 'la plus musicale'], hour_ask: ['Quand écoutes-tu', 'le plus ?'],
  hour_exact: 'Tu connais ton rythme.', hour_near: 'Presque. Décale un peu.', hour_night: 'Raté. Tu as essayé de dormir ?', hour_miss: 'Raté. On a vu quand tu écoutes vraiment.',
  found_head: ['Ce titre,', 'la Vague te l’a trouvé'], found_after: { one: 'fois tu l’as lancé toi-même', other: 'fois tu l’as lancé toi-même' },
  wave_asked: 'Ce que tu as le plus demandé à la Vague',
  shift_head: ['Tes goûts', 'ont basculé'], shift_weeks: { one: 'il y a {n} semaine', other: 'il y a {n} semaines' }, shift_before: 'Avant', shift_after: 'Après',
  genres_head: ['De quoi est faite', 'ta musique'],
  aria_mute: 'Couper le son', aria_unmute: 'Activer le son', aria_close: 'Fermer',
  toast_close: 'Dans l’appli, Wrapped se ferme ici', toast_making: 'Création de l’image…', toast_saved: 'Image enregistrée', toast_failed: 'Partage impossible'
}

STRINGS.id = {
  months_since: { 9: 'sejak September', 10: 'sejak Oktober', 11: 'sejak November', 12: 'sejak Desember' },
  unknown_artist: 'Artis tak dikenal', untitled: 'Tanpa judul',
  intro_title: '{year}-mu', intro_partial: 'Ya, hampir: {since} sampai kini', intro_full: 'Ada yang bakal mengejutkanmu', intro_sound: 'Lebih asyik pakai suara', intro_go: 'Buka',
  since_q: 'Setahun?', since_almost: 'Yah… hampir.', since_late: ['Kamu bergabung {date},', 'jadi dihitung dari hari itu.'],
  since_count: { other: ['Kami menghitung {since},', 'jadi ini {n} bulan, bukan setahun.'] },
  since_what: 'Tapi bulan yang seru.',
  rank_og: 'Sejak awal', rank_early: 'Perintis', rank_fresh: 'Anak baru', rank_since: 'bersama kami sejak {date}',
  rank_before: ['Kamu datang', 'sebelum rilis'], rank_day0: ['Kamu datang di hari', 'kami dibuka'], rank_when: 'Saat kamu datang,',
  rank_days: { other: 'umur kami baru {n} hari' },
  rank_months: { other: 'umur kami sudah {n} bulan' },
  scratch_hint: 'Gosok untuk melihat', scratch_top: 'top {n} artismu', scratch_one: 'artismu',
  podium_place: 'Peringkat {n}', podium_minutes: { other: '{n} menit bersama' },
  times: { other: '{n} kali' },
  repeat_row: 'berturut-turut. {note}', repeat_low: 'Wajar, nempel.', repeat_mid: 'Kayaknya suka?', repeat_high: 'Tetangga sudah hafal.',
  day_big: ['HARI', 'KAMU'], day_sub: ['Hari dengan', 'musik terbanyak'], hours_short: '{n} j', minutes_short: '{n} mnt', day_played: 'Hari itu musik diputar',
  unpack_title: ['Top {n}', 'lagu'], unpack_hint: 'Tarik untuk membuka', unpack_mix: 'Mix {year}', tracks_count: { other: '{n} lagu' },
  tracks_top: ['Top {n}', 'lagumu'], tracks_one: ['Lagu nomor', 'satu kamu'],
  sum_track: 'lagu tahun ini · {artist}', sum_artist: 'Artis', sum_artists: 'Artis', sum_track_one: 'Lagu', sum_tracks: 'Lagu',
  minutes_since: { other: 'menit {since}' },
  send: 'Bagikan', again: 'Ulangi',
  quiet_title: 'Masih sepi', quiet_text: ['Musiknya belum cukup', 'untuk dirangkum.'], quiet_more: 'Putar sesuatu, kami ingat.', quiet_listen: 'Dengarkan', quiet_restart: 'Dari awal',
  judge_light: 'Awal yang lumayan.', judge_mid: 'Mantap terus.', judge_high: 'Keren juga.', judge_max: 'Kamu pernah tidur?',
  guess_exact: ['Nyaris pas. Mencurigakan.', 'Kamu hitung, ya?'], guess_near: ['Hampir! Kamu kenal dirimu.', 'Dekat sekali.'],
  guess_low: { other: 'Tebakanmu kurang {n} kali lipat.' }, guess_low_bit: 'Kamu terlalu merendah.',
  guess_high: { other: 'Tebakanmu lebih {n} kali lipat.' }, guess_high_bit: 'Kamu agak percaya diri.',
  minutes_title: { other: 'Menit {since}' },
  guess_feel: ['Beberapa album', 'Sehari kerja penuh musik', 'Hampir sehari nonstop', 'Akhir pekan penuh', 'Liburan pakai headphone', 'Sebulan tanpa hening', 'Headphone dilepas nggak?'],
  guess_you: 'Tebakanmu: {n}', guess_ask: ['Menurutmu,', 'berapa lama kamu dengar?'], guess_aria: 'Berapa menit',
  guess_unit: { other: 'menit' },
  guess_hours: { other: ', alias {n} jam' }, guess_go: 'Segini',
  could: { other: 'Dalam {n} menit kamu bisa' },
  cmp_times: { other: 'kali' },
  cmp_titanic: 'menonton “Titanic”', cmp_titanic_note: 'filmnya 3 jam 14 menit',
  cmp_potter: 'menonton “Harry Potter”', cmp_potter_note: '8 filmnya total 19 jam 39 menit',
  cmp_friends: 'menonton ulang “Friends”', cmp_friends_note: '10 musimnya sekitar 87 jam',
  cmp_football: 'menonton bola', cmp_football_note: 'satu laga 90 menit', cmp_football_word: { other: 'laga' },
  cmp_flight: 'terbang ke New York', cmp_flight_note: 'dari London, sekitar 8 jam',
  cmp_sleep: 'tidur', cmp_sleep_note: '8 jam semalam, tanpa alarm', cmp_sleep_word: { other: 'malam' },
  cmp_war: 'membaca “War and Peace”', cmp_war_note: 'sekitar 33 jam membaca',
  cmp_eggs: 'merebus', cmp_eggs_note: 'satu per satu, masing-masing 10 menit', cmp_eggs_word: { other: 'telur' },
  cmp_sunrise: 'melihat dari ISS', cmp_sunrise_note: 'ISS mengelilingi Bumi dalam 93 menit', cmp_sunrise_word: { other: 'matahari terbit' },
  cmp_walk: 'berjalan kaki', cmp_walk_note: 'tanpa henti, 5 km per jam', cmp_walk_word: { other: 'kilometer' },
  cmp_days: 'dan musik terus jalan', cmp_days_head: { other: 'Putar {n} menit nonstop,' }, cmp_days_note: 'siang malam, tanpa tidur dan jeda', cmp_days_word: { other: 'hari' },
  cmp_moon: 'ke Bulan dan kembali', cmp_moon_note: 'misi Apollo 11 berlangsung 8 hari', km: '{n} km',
  romance_head: 'Kisah cintamu tahun ini', romance_span: { other: 'dalam {n} hari, sejak {date}' }, romance_silence: 'Lalu hening.',
  romance_ask: { other: ['{n} hari kamu tak lepas', 'dari satu lagu.', 'Berapa kali diputar?'] },
  romance_exact: 'Ingat semuanya. Belum move on?', romance_near: 'Hampir. Rasanya ada, hitungnya hilang.', romance_far: 'Cepat lupa sama mantan.',
  skips_head: ['Kalau lagunya bukan selera,', 'kamu lewati setelah'], seconds: { other: 'detik' },
  skips_note: { other: '{n} lagu tak sampai ke reff' },
  loyal_of: '0 dari {n}', loyal_skips: 'dilewati', loyal_never: 'tak pernah kamu lewati.',
  perday_head: ['Rata-rata per hari', 'kamu mendengar'], perday_unit: { other: 'menit' }, perday_since: 'tiap hari {since}', perday_year: 'tiap hari, setahun penuh',
  devotion_all: 'dari semua menitmu', devotion_took: 'milik satu artis.',
  part_labels: ['Dini hari', 'Pagi', 'Siang', 'Sore–malam'], part_of: ['dini hari', 'pagi', 'siang', 'sore–malam'],
  hour_head: ['Jam paling', 'musikalmu'], hour_ask: ['Kapan kamu paling', 'banyak mendengar?'],
  hour_exact: 'Kamu tahu rutinitasmu.', hour_near: 'Hampir. Geser jamnya sedikit.', hour_night: 'Salah. Sudah coba tidur?', hour_miss: 'Salah. Kami tahu jam dengarmu.',
  found_head: ['Lagu ini', 'ditemukan Wave untukmu'], found_after: { other: 'kali kamu putar sendiri' },
  wave_asked: 'Yang paling sering kamu minta ke Wave',
  shift_head: ['Seleramu', 'berbalik'], shift_weeks: { other: '{n} minggu lalu' }, shift_before: 'Dulu', shift_after: 'Kini',
  genres_head: ['Kamu terbuat', 'dari apa'],
  aria_mute: 'Matikan suara', aria_unmute: 'Nyalakan suara', aria_close: 'Tutup',
  toast_close: 'Di aplikasi, Wrapped ditutup di sini', toast_making: 'Menyiapkan gambar…', toast_saved: 'Gambar disimpan', toast_failed: 'Gagal membagikan'
}

STRINGS.it = {
  months_since: { 9: 'da settembre', 10: 'da ottobre', 11: 'da novembre', 12: 'da dicembre' },
  unknown_artist: 'Artista sconosciuto', untitled: 'Senza titolo',
  intro_title: 'Il tuo {year}', intro_partial: 'Beh, quasi: {since} a oggi', intro_full: 'Qualcosa ti sorprenderà', intro_sound: 'Meglio con l’audio', intro_go: 'Scarta',
  since_q: 'Un anno?', since_almost: 'Beh… quasi.', since_late: ['Sei con noi dal {date},', 'quindi contiamo da lì.'],
  since_count: { one: ['Contiamo {since},', 'quindi è {n} mese, non un anno.'], other: ['Contiamo {since},', 'quindi sono {n} mesi, non un anno.'] },
  since_what: 'Ma che mesi.',
  rank_og: 'Dall’inizio', rank_early: 'Avanguardia', rank_fresh: 'Volto nuovo', rank_since: 'con noi dal {date}',
  rank_before: ['Eri con noi già', 'prima del lancio'], rank_day0: ['Sei con noi dal giorno', 'in cui abbiamo aperto'], rank_when: 'Al tuo arrivo',
  rank_days: { one: 'avevamo solo {n} giorno', other: 'avevamo solo {n} giorni' },
  rank_months: { one: 'avevamo già {n} mese', other: 'avevamo già {n} mesi' },
  scratch_hint: 'Gratta per scoprire', scratch_top: 'i tuoi top {n} artisti', scratch_one: 'il tuo artista',
  podium_place: '{n}° posto', podium_minutes: { one: '{n} minuto insieme', other: '{n} minuti insieme' },
  times: { one: '{n} volta', other: '{n} volte' },
  repeat_row: 'di fila. {note}', repeat_low: 'Capita.', repeat_mid: 'Ti è piaciuto, eh?', repeat_high: 'I vicini sanno le parole.',
  day_big: ['IL TUO', 'GIORNO'], day_sub: ['Il giorno con', 'più musica'], hours_short: '{n} h', minutes_short: '{n} min', day_played: 'Quel giorno la musica ha suonato',
  unpack_title: ['Top {n}', 'brani'], unpack_hint: 'Tira per scartare', unpack_mix: 'Mix {year}', tracks_count: { one: '{n} brano', other: '{n} brani' },
  tracks_top: ['I tuoi top {n}', 'brani'], tracks_one: ['Il tuo brano', 'numero uno'],
  sum_track: 'brano dell’anno · {artist}', sum_artist: 'Artista', sum_artists: 'Artisti', sum_track_one: 'Brano', sum_tracks: 'Brani',
  minutes_since: { one: 'minuto {since}', other: 'minuti {since}' },
  send: 'Condividi', again: 'Rivedi',
  quiet_title: 'Ancora silenzio', quiet_text: ['Troppo poca musica', 'per un bilancio.'], quiet_more: 'Metti qualcosa, ce lo ricorderemo.', quiet_listen: 'Ascolta', quiet_restart: 'Da capo',
  judge_light: 'Niente male come inizio.', judge_mid: 'Vai forte.', judge_high: 'Davvero notevole.', judge_max: 'Ma tu dormi?',
  guess_exact: ['Quasi esatto. Sospetto.', 'Li hai contati?'], guess_near: ['Quasi! Ti conosci.', 'Vicinissimo.'],
  guess_low: { one: 'In realtà {n} volta di più.', other: 'In realtà {n} volte di più.' }, guess_low_bit: 'Quanta modestia.',
  guess_high: { one: 'In realtà {n} volta di meno.', other: 'In realtà {n} volte di meno.' }, guess_high_bit: 'Un po’ troppo ottimismo.',
  minutes_title: { one: 'Minuto {since}', other: 'Minuti {since}' },
  guess_feel: ['Un paio di album', 'Una giornata di lavoro', 'Quasi un giorno di fila', 'Un intero weekend', 'Una vacanza in cuffia', 'Un mese senza silenzio', 'Ma le cuffie le togli?'],
  guess_you: 'Pensavi: {n}', guess_ask: ['Secondo te,', 'quanto hai ascoltato?'], guess_aria: 'Quanti minuti',
  guess_unit: { one: 'minuto', other: 'minuti' },
  guess_hours: { one: ', cioè {n} ora', other: ', cioè {n} ore' }, guess_go: 'Tanto così',
  could: { one: 'In {n} minuto potresti', other: 'In {n} minuti potresti' },
  cmp_times: { one: 'volta', other: 'volte' },
  cmp_titanic: 'guardare «Titanic»', cmp_titanic_note: 'il film dura 3 ore e 14 minuti',
  cmp_potter: 'rivedere «Harry Potter»', cmp_potter_note: 'gli 8 film durano 19 ore e 39 minuti',
  cmp_friends: 'rivedere «Friends»', cmp_friends_note: 'le 10 stagioni sono circa 87 ore',
  cmp_football: 'guardare il calcio', cmp_football_note: 'una partita dura 90 minuti', cmp_football_word: { one: 'partita', other: 'partite' },
  cmp_flight: 'volare a New York', cmp_flight_note: 'da Londra, circa 8 ore',
  cmp_sleep: 'dormire', cmp_sleep_note: '8 ore a notte, senza sveglia', cmp_sleep_word: { one: 'notte', other: 'notti' },
  cmp_war: 'leggere «Guerra e pace»', cmp_war_note: 'sono circa 33 ore di lettura',
  cmp_eggs: 'rassodare', cmp_eggs_note: 'uno alla volta, 10 minuti ciascuno', cmp_eggs_word: { one: 'uovo', other: 'uova' },
  cmp_sunrise: 'vedere dalla ISS', cmp_sunrise_note: 'la ISS gira attorno alla Terra in 93 minuti', cmp_sunrise_word: { one: 'alba', other: 'albe' },
  cmp_walk: 'camminare per', cmp_walk_note: 'senza soste, a 5 km l’ora', cmp_walk_word: { one: 'chilometro', other: 'chilometri' },
  cmp_days: 'e la musica suonerà', cmp_days_head: { one: 'Premi play per {n} minuto', other: 'Premi play per {n} minuti' }, cmp_days_note: 'giorno e notte, senza sonno né pause', cmp_days_word: { one: 'giorno', other: 'giorni' },
  cmp_moon: 'andare sulla Luna e tornare', cmp_moon_note: 'la missione Apollo 11 durò 8 giorni', km: '{n} km',
  romance_head: 'La tua storia dell’anno', romance_span: { one: 'in {n} giorno, dal {date}', other: 'in {n} giorni, dal {date}' }, romance_silence: 'Poi il silenzio.',
  romance_ask: { one: ['Per {n} giorno non hai', 'mollato un brano.', 'Quante volte?'], other: ['Per {n} giorni non hai', 'mollato un brano.', 'Quante volte?'] },
  romance_exact: 'Ricordi tutto. Non ti è passata?', romance_near: 'Quasi. Amore sì, conto no.', romance_far: 'Memoria corta per gli ex.',
  skips_head: ['Se un brano non va,', 'lo salti dopo'], seconds: { one: 'secondo', other: 'secondi' },
  skips_note: { one: '{n} brano non è arrivato al ritornello', other: '{n} brani non sono arrivati al ritornello' },
  loyal_of: '0 su {n}', loyal_skips: 'salti', loyal_never: 'non l’hai mai saltato.',
  perday_head: ['In media al giorno', 'ascolti'], perday_unit: { one: 'minuto', other: 'minuti' }, perday_since: 'ogni giorno {since}', perday_year: 'ogni giorno, tutto l’anno',
  devotion_all: 'di tutti i tuoi minuti', devotion_took: 'sono di un solo artista.',
  part_labels: ['Di notte', 'Di mattina', 'Di pomeriggio', 'Di sera'], part_of: ['di notte', 'di mattina', 'di pomeriggio', 'di sera'],
  hour_head: ['La tua ora', 'più musicale'], hour_ask: ['Quando ascolti', 'di più?'],
  hour_exact: 'Conosci i tuoi ritmi.', hour_near: 'Quasi. Sposta un po’ l’orologio.', hour_night: 'No. Hai provato a dormire?', hour_miss: 'No. Abbiamo visto quando ascolti davvero.',
  found_head: ['Questo brano', 'te l’ha trovato l’Onda'], found_after: { one: 'volta l’hai messo tu', other: 'volte l’hai messo tu' },
  wave_asked: 'Cosa hai chiesto di più all’Onda',
  shift_head: ['I tuoi gusti', 'si sono ribaltati'], shift_weeks: { one: '{n} settimana fa', other: '{n} settimane fa' }, shift_before: 'Prima', shift_after: 'Dopo',
  genres_head: ['Di cosa è fatta', 'la tua musica'],
  aria_mute: 'Disattiva audio', aria_unmute: 'Attiva audio', aria_close: 'Chiudi',
  toast_close: 'Nell’app Wrapped si chiude qui', toast_making: 'Creo l’immagine…', toast_saved: 'Immagine salvata', toast_failed: 'Condivisione non riuscita'
}

STRINGS.pl = {
  months_since: { 9: 'od września', 10: 'od października', 11: 'od listopada', 12: 'od grudnia' },
  unknown_artist: 'Nieznany artysta', untitled: 'Bez tytułu',
  intro_title: 'Twój {year}', intro_partial: 'No, prawie: {since} do teraz', intro_full: 'Coś cię na pewno zaskoczy', intro_sound: 'Lepiej z dźwiękiem', intro_go: 'Rozpakuj',
  since_q: 'Rok?', since_almost: 'No… prawie.', since_late: ['Jesteś z nami od {date},', 'więc liczymy od tego dnia.'],
  since_count: { one: ['Liczymy {since},', 'więc to {n} miesiąc, nie rok.'], few: ['Liczymy {since},', 'więc to {n} miesiące, nie rok.'], many: ['Liczymy {since},', 'więc to {n} miesięcy, nie rok.'] },
  since_what: 'Ale za to jakie.',
  rank_og: 'Od samego początku', rank_early: 'Wcześnie', rank_fresh: 'Nowa twarz', rank_since: 'z nami od {date}',
  rank_before: ['Jesteś z nami', 'sprzed premiery'], rank_day0: ['Start w dniu,', 'w którym ruszyliśmy'], rank_when: 'Na twój start',
  rank_days: { one: 'mieliśmy dopiero {n} dzień', few: 'mieliśmy dopiero {n} dni', many: 'mieliśmy dopiero {n} dni' },
  rank_months: { one: 'mieliśmy już {n} miesiąc', few: 'mieliśmy już {n} miesiące', many: 'mieliśmy już {n} miesięcy' },
  scratch_hint: 'Zdrap, żeby poznać', scratch_top: 'top {n} wykonawców', scratch_one: 'swojego artystę',
  podium_place: '{n}. miejsce', podium_minutes: { one: '{n} minuta razem', few: '{n} minuty razem', many: '{n} minut razem' },
  times: { one: '{n} raz', few: '{n} razy', many: '{n} razy' },
  repeat_row: 'z rzędu. {note}', repeat_low: 'Zdarza się, wpadło w ucho.', repeat_mid: 'Chyba się spodobał?', repeat_high: 'Sąsiedzi już znają słowa.',
  day_big: ['TWÓJ', 'DZIEŃ'], day_sub: ['Dzień, w którym muzyki', 'było najwięcej'], hours_short: '{n} godz.', minutes_short: '{n} min', day_played: 'Tego dnia muzyka grała',
  unpack_title: ['Top {n}', 'utworów'], unpack_hint: 'Pociągnij, by rozpakować', unpack_mix: 'Miks {year}', tracks_count: { one: '{n} utwór', few: '{n} utwory', many: '{n} utworów' },
  tracks_top: ['Twoje top {n}', 'utworów'], tracks_one: ['Twój główny', 'utwór'],
  sum_track: 'utwór roku · {artist}', sum_artist: 'Artysta', sum_artists: 'Artyści', sum_track_one: 'Utwór', sum_tracks: 'Utwory',
  minutes_since: { one: 'minuta {since}', few: 'minuty {since}', many: 'minut {since}' },
  send: 'Udostępnij', again: 'Jeszcze raz',
  quiet_title: 'Na razie cicho', quiet_text: ['Za mało muzyki,', 'by coś podsumować.'], quiet_more: 'Włącz coś, wszystko zapamiętamy.', quiet_listen: 'Słuchaj', quiet_restart: 'Od nowa',
  judge_light: 'Niezły początek.', judge_mid: 'Idziesz pewnie.', judge_high: 'Całkiem nieźle.', judge_max: 'Śpisz ty w ogóle?',
  guess_exact: ['Prawie w punkt. Podejrzane.', 'To było liczone?'], guess_near: ['Prawie! Znasz siebie.', 'Bardzo blisko.'],
  guess_low: { one: 'Tak naprawdę {n} raz więcej.', few: 'Tak naprawdę {n} razy więcej.', many: 'Tak naprawdę {n} razy więcej.' }, guess_low_bit: 'Skromność aż miło.',
  guess_high: { one: 'Tak naprawdę {n} raz mniej.', few: 'Tak naprawdę {n} razy mniej.', many: 'Tak naprawdę {n} razy mniej.' }, guess_high_bit: 'Trochę na wyrost.',
  minutes_title: { one: 'Minuta {since}', few: 'Minuty {since}', many: 'Minut {since}' },
  guess_feel: ['Kilka albumów', 'Dzień pracy z muzyką', 'Prawie doba bez przerwy', 'Cały weekend', 'Urlop w słuchawkach', 'Miesiąc bez ciszy', 'Zdejmujesz słuchawki?'],
  guess_you: 'Twój typ: {n}', guess_ask: ['Jak myślisz,', 'ile udało się przesłuchać?'], guess_aria: 'Ile minut',
  guess_unit: { one: 'minuta', few: 'minuty', many: 'minut' },
  guess_hours: { one: ', czyli {n} godzina', few: ', czyli {n} godziny', many: ', czyli {n} godzin' }, guess_go: 'Tyle',
  could: { one: 'W {n} minutę można by', few: 'W {n} minuty można by', many: 'W {n} minut można by' },
  cmp_times: { one: 'raz', few: 'razy', many: 'razy' },
  cmp_titanic: 'obejrzeć „Titanica”', cmp_titanic_note: 'film trwa 3 godziny 14 minut',
  cmp_potter: 'obejrzeć „Harry’ego Pottera”', cmp_potter_note: 'wszystkie 8 filmów to 19 godz. 39 min',
  cmp_friends: 'obejrzeć „Przyjaciół”', cmp_friends_note: 'wszystkie 10 sezonów to około 87 godzin',
  cmp_football: 'obejrzeć piłkę', cmp_football_note: 'jeden mecz to 90 minut', cmp_football_word: { one: 'mecz', few: 'mecze', many: 'meczów' },
  cmp_flight: 'dolecieć do Nowego Jorku', cmp_flight_note: 'z Londynu, około 8 godzin',
  cmp_sleep: 'przespać', cmp_sleep_note: 'po 8 godzin, bez budzika', cmp_sleep_word: { one: 'noc', few: 'noce', many: 'nocy' },
  cmp_war: 'przeczytać „Wojnę i pokój”', cmp_war_note: 'to około 33 godzin czytania',
  cmp_eggs: 'ugotować na twardo', cmp_eggs_note: 'po jednym, 10 minut na każde', cmp_eggs_word: { one: 'jajko', few: 'jajka', many: 'jajek' },
  cmp_sunrise: 'zobaczyć z ISS', cmp_sunrise_note: 'ISS okrąża Ziemię w 93 minuty', cmp_sunrise_word: { one: 'wschód słońca', few: 'wschody słońca', many: 'wschodów słońca' },
  cmp_walk: 'przejść pieszo', cmp_walk_note: 'bez postojów, 5 km na godzinę', cmp_walk_word: { one: 'kilometr', few: 'kilometry', many: 'kilometrów' },
  cmp_days: 'i muzyka będzie grać', cmp_days_head: { one: 'Włącz {n} minutę bez przerwy,', few: 'Włącz {n} minuty bez przerwy,', many: 'Włącz {n} minut bez przerwy,' }, cmp_days_note: 'całą dobę, bez snu i pauz', cmp_days_word: { one: 'dzień', few: 'dni', many: 'dni' },
  cmp_moon: 'polecieć na Księżyc i z powrotem', cmp_moon_note: 'misja Apollo 11 trwała 8 dni', km: '{n} km',
  romance_head: 'Twój romans tego roku', romance_span: { one: 'w {n} dzień, od {date}', few: 'w {n} dni, od {date}', many: 'w {n} dni, od {date}' }, romance_silence: 'A potem cisza.',
  romance_ask: { one: ['{n} dzień bez przerwy', 'jeden utwór.', 'Ile odtworzeń?'], few: ['{n} dni bez przerwy', 'jeden utwór.', 'Ile odtworzeń?'], many: ['{n} dni bez przerwy', 'jeden utwór.', 'Ile odtworzeń?'] },
  romance_exact: 'Wszystko w pamięci. Jeszcze nie przeszło?', romance_near: 'Prawie. Uczucie było, rachunek zginął.', romance_far: 'Krótka pamięć do byłych.',
  skips_head: ['Jeśli utwór nie twój,', 'przełączasz po'], seconds: { one: 'sekundzie', few: 'sekundach', many: 'sekundach' },
  skips_note: { one: '{n} utwór nie doczekał refrenu', few: '{n} utwory nie doczekały refrenu', many: '{n} utworów nie doczekało refrenu' },
  loyal_of: '0 z {n}', loyal_skips: 'pominięć', loyal_never: 'zawsze do samego końca.',
  perday_head: ['Średnio dziennie', 'słuchasz'], perday_unit: { one: 'minutę', few: 'minuty', many: 'minut' }, perday_since: 'codziennie {since}', perday_year: 'codziennie przez cały rok',
  devotion_all: 'wszystkich twoich minut', devotion_took: 'to jeden artysta.',
  part_labels: ['W nocy', 'Rano', 'Po południu', 'Wieczorem'], part_of: ['w nocy', 'rano', 'po południu', 'wieczorem'],
  hour_head: ['Twoja najbardziej', 'muzyczna godzina'], hour_ask: ['Kiedy słuchasz', 'najwięcej?'],
  hour_exact: 'Znasz swój rytm.', hour_near: 'Prawie. Przesuń trochę zegar.', hour_night: 'Pudło. A sen?', hour_miss: 'Pudło. Widzieliśmy, kiedy naprawdę słuchasz.',
  found_head: ['Ten utwór', 'znalazła ci Fala'], found_after: { one: 'raz leci już z twojego wyboru', few: 'razy leci już z twojego wyboru', many: 'razy leci już z twojego wyboru' },
  wave_asked: 'O to najczęściej prosisz Falę',
  shift_head: ['Twój gust', 'się odwrócił'], shift_weeks: { one: '{n} tydzień temu', few: '{n} tygodnie temu', many: '{n} tygodni temu' }, shift_before: 'Przed', shift_after: 'Po',
  genres_head: ['Z czego się', 'składasz'],
  aria_mute: 'Wycisz', aria_unmute: 'Włącz dźwięk', aria_close: 'Zamknij',
  toast_close: 'W aplikacji Wrapped zamknie się tutaj', toast_making: 'Tworzę obrazek…', toast_saved: 'Obrazek zapisany', toast_failed: 'Nie udało się udostępnić'
}

STRINGS.pt = {
  months_since: { 9: 'desde setembro', 10: 'desde outubro', 11: 'desde novembro', 12: 'desde dezembro' },
  unknown_artist: 'Artista desconhecido', untitled: 'Sem título',
  intro_title: 'Seu {year}', intro_partial: 'Bem, quase: {since} até agora', intro_full: 'Algo vai te surpreender', intro_sound: 'Melhor com som', intro_go: 'Abrir',
  since_q: 'Um ano?', since_almost: 'Bem… quase.', since_late: ['Você chegou em {date},', 'então contamos desse dia.'],
  since_count: { one: ['Contamos {since},', 'então é {n} mês, não um ano.'], other: ['Contamos {since},', 'então são {n} meses, não um ano.'] },
  since_what: 'Mas que meses.',
  rank_og: 'Desde o começo', rank_early: 'Vanguarda', rank_fresh: 'Cara nova', rank_since: 'com a gente desde {date}',
  rank_before: ['Você chegou antes', 'do lançamento'], rank_day0: ['Você chegou no dia', 'em que abrimos'], rank_when: 'Quando você chegou,',
  rank_days: { one: 'a gente tinha só {n} dia', other: 'a gente tinha só {n} dias' },
  rank_months: { one: 'a gente já tinha {n} mês', other: 'a gente já tinha {n} meses' },
  scratch_hint: 'Raspe para descobrir', scratch_top: 'seu top {n} artistas', scratch_one: 'seu artista',
  podium_place: '{n}º lugar', podium_minutes: { one: '{n} minuto com você', other: '{n} minutos com você' },
  times: { one: '{n} vez', other: '{n} vezes' },
  repeat_row: 'seguidas. {note}', repeat_low: 'Acontece, grudou.', repeat_mid: 'Gostou, né?', repeat_high: 'Os vizinhos já sabem a letra.',
  day_big: ['SEU', 'DIA'], day_sub: ['O dia com', 'mais música'], hours_short: '{n} h', minutes_short: '{n} min', day_played: 'Nesse dia a música tocou',
  unpack_title: ['Top {n}', 'faixas'], unpack_hint: 'Puxe para abrir', unpack_mix: 'Mix {year}', tracks_count: { one: '{n} faixa', other: '{n} faixas' },
  tracks_top: ['Seu top {n}', 'faixas'], tracks_one: ['Sua faixa', 'número um'],
  sum_track: 'faixa do ano · {artist}', sum_artist: 'Artista', sum_artists: 'Artistas', sum_track_one: 'Faixa', sum_tracks: 'Faixas',
  minutes_since: { one: 'minuto {since}', other: 'minutos {since}' },
  send: 'Compartilhar', again: 'De novo',
  quiet_title: 'Ainda em silêncio', quiet_text: ['Pouca música ainda', 'para um balanço.'], quiet_more: 'Toque algo, vamos lembrar.', quiet_listen: 'Ouvir', quiet_restart: 'Do início',
  judge_light: 'Um bom começo.', judge_mid: 'Indo firme.', judge_high: 'Nada mal mesmo.', judge_max: 'Você dorme?',
  guess_exact: ['Quase na mosca. Suspeito.', 'Você contou?'], guess_near: ['Quase! Você se conhece.', 'Muito perto.'],
  guess_low: { one: 'Na verdade, {n} vez mais.', other: 'Na verdade, {n} vezes mais.' }, guess_low_bit: 'Quanta modéstia.',
  guess_high: { one: 'Na verdade, {n} vez menos.', other: 'Na verdade, {n} vezes menos.' }, guess_high_bit: 'Você se achou um pouco.',
  minutes_title: { one: 'Minuto {since}', other: 'Minutos {since}' },
  guess_feel: ['Uns dois álbuns', 'Um dia de trabalho', 'Quase um dia sem pausa', 'Um fim de semana inteiro', 'Férias de fone', 'Um mês sem silêncio', 'Você tira o fone?'],
  guess_you: 'Seu palpite: {n}', guess_ask: ['Quanto você acha', 'que já ouviu?'], guess_aria: 'Quantos minutos',
  guess_unit: { one: 'minuto', other: 'minutos' },
  guess_hours: { one: ', ou {n} hora', other: ', ou {n} horas' }, guess_go: 'Isso tudo',
  could: { one: 'Em {n} minuto daria para', other: 'Em {n} minutos daria para' },
  cmp_times: { one: 'vez', other: 'vezes' },
  cmp_titanic: 'ver “Titanic”', cmp_titanic_note: 'o filme dura 3 horas e 14 minutos',
  cmp_potter: 'rever “Harry Potter”', cmp_potter_note: 'os 8 filmes duram 19 horas e 39 minutos',
  cmp_friends: 'rever “Friends”', cmp_friends_note: 'as 10 temporadas dão umas 87 horas',
  cmp_football: 'ver futebol', cmp_football_note: 'um jogo dura 90 minutos', cmp_football_word: { one: 'jogo', other: 'jogos' },
  cmp_flight: 'voar até Nova York', cmp_flight_note: 'saindo de Londres, umas 8 horas',
  cmp_sleep: 'dormir', cmp_sleep_note: '8 horas por noite, sem despertador', cmp_sleep_word: { one: 'noite', other: 'noites' },
  cmp_war: 'ler “Guerra e Paz”', cmp_war_note: 'são umas 33 horas de leitura',
  cmp_eggs: 'cozinhar', cmp_eggs_note: 'um por vez, 10 minutos cada', cmp_eggs_word: { one: 'ovo', other: 'ovos' },
  cmp_sunrise: 'ver da Estação Espacial', cmp_sunrise_note: 'a estação dá a volta na Terra em 93 min', cmp_sunrise_word: { one: 'nascer do sol', other: 'nasceres do sol' },
  cmp_walk: 'caminhar', cmp_walk_note: 'sem parar, a 5 km por hora', cmp_walk_word: { one: 'quilômetro', other: 'quilômetros' },
  cmp_days: 'e a música vai tocar', cmp_days_head: { one: 'Dê o play por {n} minuto', other: 'Dê o play por {n} minutos' }, cmp_days_note: 'dia e noite, sem sono nem pausa', cmp_days_word: { one: 'dia', other: 'dias' },
  cmp_moon: 'ir à Lua e voltar', cmp_moon_note: 'a missão Apollo 11 durou 8 dias', km: '{n} km',
  romance_head: 'Seu romance do ano', romance_span: { one: 'em {n} dia, desde {date}', other: 'em {n} dias, desde {date}' }, romance_silence: 'E depois, silêncio.',
  romance_ask: { one: ['{n} dia sem largar', 'uma faixa.', 'Quantas vezes tocou?'], other: ['{n} dias sem largar', 'uma faixa.', 'Quantas vezes tocou?'] },
  romance_exact: 'Você lembra tudo. Ainda dói?', romance_near: 'Quase. Teve amor, perdeu a conta.', romance_far: 'Memória curta para ex.',
  skips_head: ['Se a faixa não é a sua,', 'você pula depois de'], seconds: { one: 'segundo', other: 'segundos' },
  skips_note: { one: '{n} faixa não chegou ao refrão', other: '{n} faixas não chegaram ao refrão' },
  loyal_of: '0 de {n}', loyal_skips: 'pulos', loyal_never: 'você nunca pulou.',
  perday_head: ['Em média, por dia', 'você ouve'], perday_unit: { one: 'minuto', other: 'minutos' }, perday_since: 'todo dia {since}', perday_year: 'todo dia, o ano inteiro',
  devotion_all: 'de todos os seus minutos', devotion_took: 'foram de um só artista.',
  part_labels: ['De madrugada', 'De manhã', 'De tarde', 'No fim do dia'], part_of: ['da madrugada', 'da manhã', 'da tarde', 'no fim do dia'],
  hour_head: ['Sua hora', 'mais musical'], hour_ask: ['Quando você', 'ouve mais?'],
  hour_exact: 'Você conhece sua rotina.', hour_near: 'Quase. Ajuste um pouco o relógio.', hour_night: 'Errou. Já tentou dormir?', hour_miss: 'Errou. Vimos quando você ouve de verdade.',
  found_head: ['Essa faixa', 'a Onda achou pra você'], found_after: { one: 'vez você tocou por conta própria', other: 'vezes você tocou por conta própria' },
  wave_asked: 'O que você mais pediu à Onda',
  shift_head: ['Seu gosto', 'virou do avesso'], shift_weeks: { one: 'há {n} semana', other: 'há {n} semanas' }, shift_before: 'Antes', shift_after: 'Depois',
  genres_head: ['Do que é feita', 'a sua música'],
  aria_mute: 'Silenciar', aria_unmute: 'Ativar som', aria_close: 'Fechar',
  toast_close: 'No app, o Wrapped fecha aqui', toast_making: 'Criando a imagem…', toast_saved: 'Imagem salva', toast_failed: 'Não deu para compartilhar'
}

STRINGS.ru = {
  months_since: { 9: 'с сентября', 10: 'с октября', 11: 'с ноября', 12: 'с декабря' },
  unknown_artist: 'Неизвестный артист', untitled: 'Без названия',
  intro_title: 'Твой {year}', intro_partial: 'Ну, почти: {since} по сейчас', intro_full: 'Кое-что тебя точно удивит', intro_sound: 'Лучше со звуком', intro_go: 'Распаковать',
  since_q: 'Год?', since_almost: 'Ну… почти.', since_late: ['Ты с нами с {date},', 'так что считаем с этого дня.'],
  since_count: { one: ['Статистику ведём {since},', 'так что это {n} месяц, а не год.'], few: ['Статистику ведём {since},', 'так что это {n} месяца, а не год.'], many: ['Статистику ведём {since},', 'так что это {n} месяцев, а не год.'] },
  since_what: 'Зато какие.',
  rank_og: 'С самого начала', rank_early: 'Из первых', rank_fresh: 'Новичок', rank_since: 'с нами с {date}',
  rank_before: ['Ты с нами', 'ещё до релиза'], rank_day0: ['Ты с нами с того дня,', 'когда мы открылись'], rank_when: 'В день встречи',
  rank_days: { one: 'нам был всего {n} день', few: 'нам было всего {n} дня', many: 'нам было всего {n} дней' },
  rank_months: { one: 'нам уже был {n} месяц', few: 'нам уже было {n} месяца', many: 'нам уже было {n} месяцев' },
  scratch_hint: 'Потри, чтобы узнать', scratch_top: 'топ-{n} исполнителей', scratch_one: 'своего артиста',
  podium_place: '{n} место', podium_minutes: { one: '{n} минута вместе', few: '{n} минуты вместе', many: '{n} минут вместе' },
  times: { one: '{n} раз', few: '{n} раза', many: '{n} раз' },
  repeat_row: 'подряд. {note}', repeat_low: 'Бывает, зацепило.', repeat_mid: 'Видимо, понравился?', repeat_high: 'Соседи уже знают слова.',
  day_big: ['ТВОЙ', 'ДЕНЬ'], day_sub: ['День, когда музыки было', 'больше всего'], hours_short: '{n} ч', minutes_short: '{n} мин', day_played: 'Музыка в этот день играла',
  unpack_title: ['Топ-{n}', 'треков'], unpack_hint: 'Потяни, чтобы распаковать', unpack_mix: 'Микс {year}', tracks_count: { one: '{n} трек', few: '{n} трека', many: '{n} треков' },
  tracks_top: ['Твои топ-{n}', 'треков'], tracks_one: ['Твой главный', 'трек'],
  sum_track: 'трек года · {artist}', sum_artist: 'Артист', sum_artists: 'Артисты', sum_track_one: 'Трек', sum_tracks: 'Треки',
  minutes_since: { one: 'минута {since}', few: 'минуты {since}', many: 'минут {since}' },
  send: 'Поделиться', again: 'Ещё раз',
  quiet_title: 'Пока тихо', quiet_text: ['Мало музыки, чтобы', 'подводить итоги.'], quiet_more: 'Включи что-нибудь, мы всё запомним.', quiet_listen: 'Слушать', quiet_restart: 'Сначала',
  judge_light: 'Неплохое начало.', judge_mid: 'Уверенно идёшь.', judge_high: 'Весьма неплохо.', judge_max: 'Ты вообще спишь?',
  guess_exact: ['Почти в точку. Подозрительно.', 'Ты что, ведёшь счёт?'], guess_near: ['Почти! Ты себя знаешь.', 'Очень близко.'],
  guess_low: { one: 'Скромно. На деле в {n} раз больше.', few: 'Скромно. На деле в {n} раза больше.', many: 'Скромно. На деле в {n} раз больше.' }, guess_low_bit: 'Скромно. На деле больше.',
  guess_high: { one: 'Смело. На деле в {n} раз меньше.', few: 'Смело. На деле в {n} раза меньше.', many: 'Смело. На деле в {n} раз меньше.' }, guess_high_bit: 'Смело. На деле меньше.',
  minutes_title: { one: 'Минута {since}', few: 'Минуты {since}', many: 'Минут {since}' },
  guess_feel: ['Пара альбомов', 'Рабочий день с музыкой', 'Почти сутки без паузы', 'Целые выходные', 'Отпуск в наушниках', 'Месяц без тишины', 'Ты наушники снимаешь?'],
  guess_you: 'Твой ответ: {n}', guess_ask: ['Как думаешь,', 'сколько вышло минут?'], guess_aria: 'Сколько минут',
  guess_unit: { one: 'минута', few: 'минуты', many: 'минут' },
  guess_hours: { one: ', это {n} час', few: ', это {n} часа', many: ', это {n} часов' }, guess_go: 'Вот столько',
  could: { one: 'За {n} минуту можно', few: 'За {n} минуты можно', many: 'За {n} минут можно' },
  cmp_times: { one: 'раз', few: 'раза', many: 'раз' },
  cmp_titanic: 'посмотреть «Титаник»', cmp_titanic_note: 'фильм идёт 3 часа 14 минут',
  cmp_potter: 'пересмотреть «Гарри Поттера»', cmp_potter_note: 'все 8 фильмов идут 19 часов 39 минут',
  cmp_friends: 'пересмотреть «Друзей»', cmp_friends_note: 'все 10 сезонов это около 87 часов',
  cmp_football: 'посмотреть футбол', cmp_football_note: 'один матч это 90 минут', cmp_football_word: { one: 'матч', few: 'матча', many: 'матчей' },
  cmp_flight: 'долететь до Нью-Йорка', cmp_flight_note: 'из Лондона, около 8 часов',
  cmp_sleep: 'проспать', cmp_sleep_note: 'по 8 часов за ночь, без будильника', cmp_sleep_word: { one: 'ночь', few: 'ночи', many: 'ночей' },
  cmp_war: 'прочитать «Войну и мир»', cmp_war_note: 'это примерно 33 часа чтения',
  cmp_eggs: 'сварить вкрутую', cmp_eggs_note: 'по одному, 10 минут на каждое', cmp_eggs_word: { one: 'яйцо', few: 'яйца', many: 'яиц' },
  cmp_sunrise: 'увидеть с борта МКС', cmp_sunrise_note: 'МКС облетает Землю за 93 минуты', cmp_sunrise_word: { one: 'рассвет', few: 'рассвета', many: 'рассветов' },
  cmp_walk: 'пройти пешком', cmp_walk_note: 'если идти без привалов, 5 км в час', cmp_walk_word: { one: 'километр', few: 'километра', many: 'километров' },
  cmp_days: 'и музыка будет играть', cmp_days_head: { one: 'Включи {n} минуту подряд,', few: 'Включи {n} минуты подряд,', many: 'Включи {n} минут подряд,' }, cmp_days_note: 'круглые сутки, без сна и пауз', cmp_days_word: { one: 'день', few: 'дня', many: 'дней' },
  cmp_moon: 'слетать на Луну и обратно', cmp_moon_note: 'миссия «Аполлон-11» длилась 8 дней', km: '{n} км',
  romance_head: 'Твой роман этого года', romance_span: { one: 'за {n} день, с {date}', few: 'за {n} дня, с {date}', many: 'за {n} дней, с {date}' }, romance_silence: 'А потом тишина.',
  romance_ask: { one: ['{n} день тебя не отпускал', 'один трек.', 'Сколько раз играл?'], few: ['{n} дня тебя не отпускал', 'один трек.', 'Сколько раз играл?'], many: ['{n} дней тебя не отпускал', 'один трек.', 'Сколько раз играл?'] },
  romance_exact: 'Помнишь всё. Ещё не отпустило?', romance_near: 'Почти. Чувства были, счёт потерян.', romance_far: 'Короткая у тебя память на бывших.',
  skips_head: ['Если трек не твой,', 'ты переключаешь через'], seconds: { one: 'секунду', few: 'секунды', many: 'секунд' },
  skips_note: { one: '{n} трек не дождался припева', few: '{n} трека не дождались припева', many: '{n} треков не дождались припева' },
  loyal_of: '0 из {n}', loyal_skips: 'пропусков', loyal_never: 'каждый раз до конца.',
  perday_head: ['В среднем за день', 'ты слушаешь'], perday_unit: { one: 'минуту', few: 'минуты', many: 'минут' }, perday_since: 'каждый день {since}', perday_year: 'каждый день весь год',
  devotion_all: 'всех твоих минут', devotion_took: 'забрал один артист.',
  part_labels: ['Ночью', 'Утром', 'Днём', 'Вечером'], part_of: ['ночи', 'утра', 'дня', 'вечера'],
  hour_head: ['Твой самый музыкальный', 'час в сутках'], hour_ask: ['Когда ты слушаешь', 'больше всего?'],
  hour_exact: 'Знаешь свой режим.', hour_near: 'Почти. Чуть сдвинь часы.', hour_night: 'Мимо. А спать когда?', hour_miss: 'Мимо. Мы видели, когда ты слушаешь.',
  found_head: ['Этот трек тебе', 'нашла волна'], found_after: { one: 'раз уже по твоему выбору', few: 'раза уже по твоему выбору', many: 'раз уже по твоему выбору' },
  wave_asked: 'Твой частый запрос волне',
  shift_head: ['Твой вкус', 'перевернулся'], shift_weeks: { one: '{n} неделю назад', few: '{n} недели назад', many: '{n} недель назад' }, shift_before: 'До', shift_after: 'После',
  genres_head: ['Из чего ты', 'состоишь'],
  aria_mute: 'Выключить звук', aria_unmute: 'Включить звук', aria_close: 'Закрыть',
  toast_close: 'Здесь Wrapped закроется в приложении', toast_making: 'Собираю картинку…', toast_saved: 'Картинка сохранена', toast_failed: 'Не получилось поделиться'
}

STRINGS.tr = {
  months_since: { 9: 'Eylül’den beri', 10: 'Ekim’den beri', 11: 'Kasım’dan beri', 12: 'Aralık’tan beri' },
  unknown_artist: 'Bilinmeyen sanatçı', untitled: 'Adsız',
  intro_title: 'Senin {year}', intro_partial: 'Neredeyse: {since} bugüne', intro_full: 'Bir şeyler seni şaşırtacak', intro_sound: 'Sesle daha güzel', intro_go: 'Aç',
  since_q: 'Bir yıl mı?', since_almost: 'Şey… neredeyse.', since_late: ['{date} gününden beri buradasın,', 'o günden sayıyoruz.'],
  since_count: { one: ['{since} sayıyoruz,', 'yani {n} ay, bir yıl değil.'], other: ['{since} sayıyoruz,', 'yani {n} ay, bir yıl değil.'] },
  since_what: 'Ama ne aylardı.',
  rank_og: 'En başından', rank_early: 'Erken gelen', rank_fresh: 'Yeni', rank_since: '{date} gününden beri bizimle',
  rank_before: ['Yayından', 'önce geldin'], rank_day0: ['Açıldığımız gün', 'geldin'], rank_when: 'Sen geldiğinde',
  rank_days: { one: 'daha {n} günlüktük', other: 'daha {n} günlüktük' },
  rank_months: { one: 'çoktan {n} aylıktık', other: 'çoktan {n} aylıktık' },
  scratch_hint: 'Kazı ve gör:', scratch_top: 'en iyi {n} sanatçın', scratch_one: 'sanatçın',
  podium_place: '{n}. sıra', podium_minutes: { one: 'birlikte {n} dakika', other: 'birlikte {n} dakika' },
  times: { one: '{n} kez', other: '{n} kez' },
  repeat_row: 'üst üste. {note}', repeat_low: 'Olur, takılmışsın.', repeat_mid: 'Belli ki sevdin?', repeat_high: 'Komşular sözleri ezberledi.',
  day_big: ['SENİN', 'GÜNÜN'], day_sub: ['En çok müzik', 'dinlediğin gün'], hours_short: '{n} sa', minutes_short: '{n} dk', day_played: 'O gün müzik çaldı',
  unpack_title: ['En iyi {n}', 'parça'], unpack_hint: 'Açmak için çek', unpack_mix: 'Mix {year}', tracks_count: { one: '{n} parça', other: '{n} parça' },
  tracks_top: ['En iyi {n}', 'parçan'], tracks_one: ['Bir numaralı', 'parçan'],
  sum_track: 'yılın parçası · {artist}', sum_artist: 'Sanatçı', sum_artists: 'Sanatçılar', sum_track_one: 'Parça', sum_tracks: 'Parçalar',
  minutes_since: { one: 'dakika, {since}', other: 'dakika, {since}' },
  send: 'Paylaş', again: 'Tekrar',
  quiet_title: 'Henüz sessiz', quiet_text: ['Özet için henüz', 'yeterli müzik yok.'], quiet_more: 'Bir şeyler çal, hepsini hatırlarız.', quiet_listen: 'Dinle', quiet_restart: 'Baştan',
  judge_light: 'Fena bir başlangıç değil.', judge_mid: 'Sağlam gidiyorsun.', judge_high: 'Gayet iyi.', judge_max: 'Sen hiç uyuyor musun?',
  guess_exact: ['Tam üstü. Şüpheli.', 'Saydın mı?'], guess_near: ['Az kaldı! Kendini biliyorsun.', 'Çok yakın.'],
  guess_low: { one: '{n} kat az tahmin ettin.', other: '{n} kat az tahmin ettin.' }, guess_low_bit: 'Alçakgönüllü davrandın.',
  guess_high: { one: '{n} kat fazla tahmin ettin.', other: '{n} kat fazla tahmin ettin.' }, guess_high_bit: 'Kendini biraz abarttın.',
  minutes_title: { one: 'Dakika, {since}', other: 'Dakika, {since}' },
  guess_feel: ['Birkaç albüm', 'Müzikli bir iş günü', 'Neredeyse tam bir gün', 'Koca bir hafta sonu', 'Kulaklıkla bir tatil', 'Sessizliksiz bir ay', 'Kulaklığı çıkarıyor musun?'],
  guess_you: 'Tahminin: {n}', guess_ask: ['Sence', 'ne kadar dinledin?'], guess_aria: 'Kaç dakika',
  guess_unit: { one: 'dakika', other: 'dakika' },
  guess_hours: { one: ', yani {n} saat', other: ', yani {n} saat' }, guess_go: 'Bu kadar',
  could: { one: '{n} dakikada yapabilirdin:', other: '{n} dakikada yapabilirdin:' },
  cmp_times: { one: 'kez', other: 'kez' },
  cmp_titanic: '“Titanik” izlemek', cmp_titanic_note: 'film 3 saat 14 dakika sürüyor',
  cmp_potter: '“Harry Potter” izlemek', cmp_potter_note: '8 filmin tamamı 19 saat 39 dakika',
  cmp_friends: '“Friends” izlemek', cmp_friends_note: '10 sezonun tamamı yaklaşık 87 saat',
  cmp_football: 'futbol izlemek', cmp_football_note: 'bir maç 90 dakika', cmp_football_word: { one: 'maç', other: 'maç' },
  cmp_flight: 'New York’a uçmak', cmp_flight_note: 'Londra’dan yaklaşık 8 saat',
  cmp_sleep: 'uyumak', cmp_sleep_note: 'gecede 8 saat, alarm yok', cmp_sleep_word: { one: 'gece', other: 'gece' },
  cmp_war: '“Savaş ve Barış” okumak', cmp_war_note: 'yaklaşık 33 saatlik okuma',
  cmp_eggs: 'haşlamak', cmp_eggs_note: 'teker teker, her biri 10 dakika', cmp_eggs_word: { one: 'yumurta', other: 'yumurta' },
  cmp_sunrise: 'uzay istasyonundan izlemek', cmp_sunrise_note: 'istasyon Dünya’yı 93 dakikada dolanır', cmp_sunrise_word: { one: 'gün doğumu', other: 'gün doğumu' },
  cmp_walk: 'yürümek', cmp_walk_note: 'mola vermeden, saatte 5 km', cmp_walk_word: { one: 'kilometre', other: 'kilometre' },
  cmp_days: 'müzik hiç susmaz', cmp_days_head: { one: '{n} dakika boyunca çal,', other: '{n} dakika boyunca çal,' }, cmp_days_note: 'gece gündüz, uykusuz ve aralıksız', cmp_days_word: { one: 'gün', other: 'gün' },
  cmp_moon: 'Ay’a gidip dönmek', cmp_moon_note: 'Apollo 11 görevi 8 gün sürdü', km: '{n} km',
  romance_head: 'Yılın aşkı', romance_span: { one: '{n} günde, {date} itibarıyla', other: '{n} günde, {date} itibarıyla' }, romance_silence: 'Sonra sessizlik.',
  romance_ask: { one: ['{n} gün boyunca', 'tek bir parça.', 'Kaç kez çaldın?'], other: ['{n} gün boyunca', 'tek bir parça.', 'Kaç kez çaldın?'] },
  romance_exact: 'Her şeyi hatırlıyorsun. Geçmedi mi?', romance_near: 'Az kaldı. Aşk vardı, sayı kayboldu.', romance_far: 'Eskileri çabuk unutuyorsun.',
  skips_head: ['Parça sana göre değilse', 'geçme süren'], seconds: { one: 'saniye', other: 'saniye' },
  skips_note: { one: '{n} parça nakarata ulaşamadı', other: '{n} parça nakarata ulaşamadı' },
  loyal_of: '0 / {n}', loyal_skips: 'atlama', loyal_never: 'bir kez bile geçmedin.',
  perday_head: ['Günde ortalama', 'dinlediğin süre'], perday_unit: { one: 'dakika', other: 'dakika' }, perday_since: '{since} her gün', perday_year: 'yıl boyu her gün',
  devotion_all: 'tüm dakikalarının', devotion_took: 'tek bir sanatçıya gitti.',
  part_labels: ['Gece', 'Sabah', 'Öğleden sonra', 'Akşam'], part_of: ['gece', 'sabah', 'öğleden sonra', 'akşam'],
  hour_head: ['Günün en', 'müzikli saatin'], hour_ask: ['En çok ne zaman', 'dinliyorsun?'],
  hour_exact: 'Düzenini biliyorsun.', hour_near: 'Yaklaştın. Saati biraz kaydır.', hour_night: 'Bilemedin. Uyumayı denedin mi?', hour_miss: 'Bilemedin. Asıl ne zaman dinlediğini gördük.',
  found_head: ['Bu parçayı sana', 'Dalga buldu'], found_after: { one: 'kez de sen kendin açtın', other: 'kez de sen kendin açtın' },
  wave_asked: 'Dalga’dan en çok istediğin',
  shift_head: ['Zevkin', 'tersine döndü'], shift_weeks: { one: '{n} hafta önce', other: '{n} hafta önce' }, shift_before: 'Önce', shift_after: 'Sonra',
  genres_head: ['Sen nelerden', 'oluşuyorsun'],
  aria_mute: 'Sesi kapat', aria_unmute: 'Sesi aç', aria_close: 'Kapat',
  toast_close: 'Uygulamada Wrapped burada kapanır', toast_making: 'Görsel hazırlanıyor…', toast_saved: 'Görsel kaydedildi', toast_failed: 'Paylaşılamadı'
}

STRINGS.uk = {
  months_since: { 9: 'з вересня', 10: 'з жовтня', 11: 'з листопада', 12: 'з грудня' },
  unknown_artist: 'Невідомий артист', untitled: 'Без назви',
  intro_title: 'Твій {year}', intro_partial: 'Ну, майже: {since} дотепер', intro_full: 'Дещо тебе точно здивує', intro_sound: 'Краще зі звуком', intro_go: 'Розпакувати',
  since_q: 'Рік?', since_almost: 'Ну… майже.', since_late: ['Ти з нами з {date},', 'тож рахуємо з цього дня.'],
  since_count: { one: ['Статистику ведемо {since},', 'тож це {n} місяць, а не рік.'], few: ['Статистику ведемо {since},', 'тож це {n} місяці, а не рік.'], many: ['Статистику ведемо {since},', 'тож це {n} місяців, а не рік.'] },
  since_what: 'Зате які.',
  rank_og: 'Із самого початку', rank_early: 'З перших', rank_fresh: 'Новачок', rank_since: 'з нами з {date}',
  rank_before: ['Ти з нами', 'ще до релізу'], rank_day0: ['Ти з нами з того дня,', 'коли ми відкрилися'], rank_when: 'У день зустрічі',
  rank_days: { one: 'нам був лише {n} день', few: 'нам було лише {n} дні', many: 'нам було лише {n} днів' },
  rank_months: { one: 'нам уже був {n} місяць', few: 'нам уже було {n} місяці', many: 'нам уже було {n} місяців' },
  scratch_hint: 'Потри, щоб дізнатися', scratch_top: 'топ-{n} виконавців', scratch_one: 'свого артиста',
  podium_place: '{n} місце', podium_minutes: { one: '{n} хвилина разом', few: '{n} хвилини разом', many: '{n} хвилин разом' },
  times: { one: '{n} раз', few: '{n} рази', many: '{n} разів' },
  repeat_row: 'поспіль. {note}', repeat_low: 'Буває, зачепило.', repeat_mid: 'Мабуть, сподобався?', repeat_high: 'Сусіди вже знають слова.',
  day_big: ['ТВІЙ', 'ДЕНЬ'], day_sub: ['День, коли музики було', 'найбільше'], hours_short: '{n} год', minutes_short: '{n} хв', day_played: 'Музика того дня грала',
  unpack_title: ['Топ-{n}', 'треків'], unpack_hint: 'Потягни, щоб розпакувати', unpack_mix: 'Мікс {year}', tracks_count: { one: '{n} трек', few: '{n} треки', many: '{n} треків' },
  tracks_top: ['Твої топ-{n}', 'треків'], tracks_one: ['Твій головний', 'трек'],
  sum_track: 'трек року · {artist}', sum_artist: 'Артист', sum_artists: 'Артисти', sum_track_one: 'Трек', sum_tracks: 'Треки',
  minutes_since: { one: 'хвилина {since}', few: 'хвилини {since}', many: 'хвилин {since}' },
  send: 'Поділитися', again: 'Ще раз',
  quiet_title: 'Поки тихо', quiet_text: ['Замало музики, щоб', 'підбивати підсумки.'], quiet_more: 'Увімкни щось, ми все запам’ятаємо.', quiet_listen: 'Слухати', quiet_restart: 'Спочатку',
  judge_light: 'Непоганий початок.', judge_mid: 'Упевнено йдеш.', judge_high: 'Дуже непогано.', judge_max: 'Ти взагалі спиш?',
  guess_exact: ['Майже в яблучко. Підозріло.', 'Ти що, ведеш лік?'], guess_near: ['Майже! Ти себе знаєш.', 'Дуже близько.'],
  guess_low: { one: 'Скромно. Насправді в {n} раз більше.', few: 'Скромно. Насправді в {n} рази більше.', many: 'Скромно. Насправді в {n} разів більше.' }, guess_low_bit: 'Скромно. Насправді більше.',
  guess_high: { one: 'Сміливо. Насправді в {n} раз менше.', few: 'Сміливо. Насправді в {n} рази менше.', many: 'Сміливо. Насправді в {n} разів менше.' }, guess_high_bit: 'Сміливо. Насправді менше.',
  minutes_title: { one: 'Хвилина {since}', few: 'Хвилини {since}', many: 'Хвилин {since}' },
  guess_feel: ['Кілька альбомів', 'Робочий день із музикою', 'Майже доба без паузи', 'Цілі вихідні', 'Відпустка в навушниках', 'Місяць без тиші', 'Ти навушники знімаєш?'],
  guess_you: 'Твоя відповідь: {n}', guess_ask: ['Як гадаєш,', 'скільки вийшло хвилин?'], guess_aria: 'Скільки хвилин',
  guess_unit: { one: 'хвилина', few: 'хвилини', many: 'хвилин' },
  guess_hours: { one: ', це {n} година', few: ', це {n} години', many: ', це {n} годин' }, guess_go: 'Ось стільки',
  could: { one: 'За {n} хвилину можна', few: 'За {n} хвилини можна', many: 'За {n} хвилин можна' },
  cmp_times: { one: 'раз', few: 'рази', many: 'разів' },
  cmp_titanic: 'подивитися «Титанік»', cmp_titanic_note: 'фільм іде 3 години 14 хвилин',
  cmp_potter: 'переглянути «Гаррі Поттера»', cmp_potter_note: 'усі 8 фільмів ідуть 19 годин 39 хвилин',
  cmp_friends: 'переглянути «Друзів»', cmp_friends_note: 'усі 10 сезонів це близько 87 годин',
  cmp_football: 'подивитися футбол', cmp_football_note: 'один матч це 90 хвилин', cmp_football_word: { one: 'матч', few: 'матчі', many: 'матчів' },
  cmp_flight: 'долетіти до Нью-Йорка', cmp_flight_note: 'з Лондона, близько 8 годин',
  cmp_sleep: 'проспати', cmp_sleep_note: 'по 8 годин за ніч, без будильника', cmp_sleep_word: { one: 'ніч', few: 'ночі', many: 'ночей' },
  cmp_war: 'прочитати «Війну і мир»', cmp_war_note: 'це приблизно 33 години читання',
  cmp_eggs: 'зварити накруто', cmp_eggs_note: 'по одному, 10 хвилин на кожне', cmp_eggs_word: { one: 'яйце', few: 'яйця', many: 'яєць' },
  cmp_sunrise: 'побачити з борту МКС', cmp_sunrise_note: 'МКС облітає Землю за 93 хвилини', cmp_sunrise_word: { one: 'світанок', few: 'світанки', many: 'світанків' },
  cmp_walk: 'пройти пішки', cmp_walk_note: 'якщо без привалів, 5 км за годину', cmp_walk_word: { one: 'кілометр', few: 'кілометри', many: 'кілометрів' },
  cmp_days: 'і музика гратиме', cmp_days_head: { one: 'Увімкни {n} хвилину поспіль,', few: 'Увімкни {n} хвилини поспіль,', many: 'Увімкни {n} хвилин поспіль,' }, cmp_days_note: 'цілодобово, без сну й пауз', cmp_days_word: { one: 'день', few: 'дні', many: 'днів' },
  cmp_moon: 'злітати на Місяць і назад', cmp_moon_note: 'місія «Аполлон-11» тривала 8 днів', km: '{n} км',
  romance_head: 'Твій роман цього року', romance_span: { one: 'за {n} день, з {date}', few: 'за {n} дні, з {date}', many: 'за {n} днів, з {date}' }, romance_silence: 'А потім тиша.',
  romance_ask: { one: ['{n} день тебе не відпускав', 'один трек.', 'Скільки разів грав?'], few: ['{n} дні тебе не відпускав', 'один трек.', 'Скільки разів грав?'], many: ['{n} днів тебе не відпускав', 'один трек.', 'Скільки разів грав?'] },
  romance_exact: 'Пам’ятаєш усе. Досі не відпустило?', romance_near: 'Майже. Почуття були, лік утрачено.', romance_far: 'Коротка в тебе пам’ять на колишніх.',
  skips_head: ['Якщо трек не твій,', 'ти перемикаєш через'], seconds: { one: 'секунду', few: 'секунди', many: 'секунд' },
  skips_note: { one: '{n} трек не дочекався приспіву', few: '{n} треки не дочекалися приспіву', many: '{n} треків не дочекалися приспіву' },
  loyal_of: '0 з {n}', loyal_skips: 'пропусків', loyal_never: 'щоразу до кінця.',
  perday_head: ['У середньому за день', 'ти слухаєш'], perday_unit: { one: 'хвилину', few: 'хвилини', many: 'хвилин' }, perday_since: 'щодня {since}', perday_year: 'щодня цілий рік',
  devotion_all: 'усіх твоїх хвилин', devotion_took: 'забрав один артист.',
  part_labels: ['Вночі', 'Зранку', 'Вдень', 'Увечері'], part_of: ['ночі', 'ранку', 'дня', 'вечора'],
  hour_head: ['Твоя наймузичніша', 'година доби'], hour_ask: ['Коли ти слухаєш', 'найбільше?'],
  hour_exact: 'Знаєш свій режим.', hour_near: 'Майже. Трохи посунь годинник.', hour_night: 'Мимо. А спати коли?', hour_miss: 'Мимо. Ми бачили, коли ти слухаєш насправді.',
  found_head: ['Цей трек тобі', 'знайшла хвиля'], found_after: { one: 'раз уже за твоїм вибором', few: 'рази вже за твоїм вибором', many: 'разів уже за твоїм вибором' },
  wave_asked: 'Твій частий запит хвилі',
  shift_head: ['Твій смак', 'перевернувся'], shift_weeks: { one: '{n} тиждень тому', few: '{n} тижні тому', many: '{n} тижнів тому' }, shift_before: 'До', shift_after: 'Після',
  genres_head: ['З чого ти', 'складаєшся'],
  aria_mute: 'Вимкнути звук', aria_unmute: 'Увімкнути звук', aria_close: 'Закрити',
  toast_close: 'Тут Wrapped закриється в застосунку', toast_making: 'Збираю картинку…', toast_saved: 'Картинку збережено', toast_failed: 'Не вдалося поділитися'
}

const pickLang = wanted => {
  for (const entry of [].concat(wanted || [], navigator.languages || [], navigator.language || [])) {
    const code = String(entry).toLowerCase().split(/[-_]/)[0]
    const known = code === 'ua' ? 'uk' : code === 'in' ? 'id' : code
    if (STRINGS[known]) return known
  }
  return 'en'
}
const LANG = pickLang(ENV.lang || ENV.query.get('lang'))
const HOUR12 = ENV.hour12 ?? new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 === true
const meridiem = hour => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`

const GENRES = {
  'Рэп': { en: 'Rap', uk: 'Реп' },
  'Электроника': { en: 'Electronic', de: 'Elektronik', es: 'Electrónica', fr: 'Électro', id: 'Elektronik', it: 'Elettronica', pl: 'Elektronika', pt: 'Eletrônica', tr: 'Elektronik', uk: 'Електроніка' },
  'Трэп': { en: 'Trap', uk: 'Треп' },
  'Поп': { en: 'Pop', uk: 'Поп' },
  'Рок': { en: 'Rock', uk: 'Рок' },
  'Хаус': { en: 'House', uk: 'Хаус' },
  'Латино': { en: 'Latin', es: 'Latina', fr: 'Latino', it: 'Latina', pl: 'Latino', pt: 'Latina', uk: 'Латино' },
  'Саундтреки': { en: 'Soundtracks', es: 'Bandas sonoras', fr: 'Bandes originales', id: 'Soundtrack', it: 'Colonne sonore', pl: 'Soundtracki', pt: 'Trilhas sonoras', tr: 'Film müzikleri', uk: 'Саундтреки' },
  'Эмбиент': { en: 'Ambient', uk: 'Ембієнт' },
  'Метал': { en: 'Metal', uk: 'Метал' },
  'Фонк': { en: 'Phonk', uk: 'Фонк' },
  'Фолк': { en: 'Folk', uk: 'Фолк' },
  'Панк': { en: 'Punk', uk: 'Панк' },
  'Эмо': { en: 'Emo', uk: 'Емо' },
  'Регги': { en: 'Reggae', uk: 'Регі' },
  'Диско': { en: 'Disco', id: 'Disko', tr: 'Disko', uk: 'Диско' },
  'Джаз': { en: 'Jazz', tr: 'Caz', uk: 'Джаз' },
  'Классика': { en: 'Classical', de: 'Klassik', es: 'Clásica', fr: 'Classique', id: 'Klasik', it: 'Classica', pl: 'Klasyka', pt: 'Clássica', tr: 'Klasik', uk: 'Класика' },
  'Аниме': { en: 'Anime', uk: 'Аніме' }
}
const genre = item => ({ ...item, name: LANG === 'ru' ? item.name : GENRES[item.name]?.[LANG] ?? GENRES[item.name]?.en ?? item.name })

const RULES = new Intl.PluralRules(LANG)
const fill = (value, vars) => Array.isArray(value) ? value.map(v => fill(v, vars)) : value.replace(/\{(\w+)\}/g, (match, name) => vars?.[name] ?? match)
const T = (key, vars) => fill(STRINGS[LANG][key], vars)
const P = (key, n, vars) => {
  const forms = STRINGS[LANG][key]
  return fill(forms[RULES.select(n)] ?? forms.other ?? forms.many, { n: spaced(n), ...vars })
}
const capital = text => text.charAt(0).toLocaleUpperCase(LANG) + text.slice(1)
const monthName = month => capital(new Intl.DateTimeFormat(LANG, { month: 'long' }).format(new Date(2026, month, 15)))
const dayMonth = date => new Intl.DateTimeFormat(LANG, { day: 'numeric', month: 'long' }).format(date)
const sinceMonth = date => STRINGS[LANG].months_since[date.getMonth() + 1] ?? ''

const FALLBACK = { year: 2026, since: '2026-10-01', until: '2026-12-28' }

const count = (v, max = 9999999) => Number.isFinite(+v) ? Math.max(0, Math.min(max, Math.round(+v))) : 0
const dateOf = v => {
  const d = new Date(`${v}T12:00:00`)
  return Number.isNaN(d.getTime()) ? null : d
}
const daysBetween = (a, b) => Math.round((b - a) / 864e5) + 1
const word = (v, fallback) => String(v ?? '').trim() || fallback

function normalize(raw) {
  const year = count(raw.year) || FALLBACK.year
  const since = dateOf(raw.since) || dateOf(FALLBACK.since)
  const joined = raw.joined && dateOf(raw.joined)
  const later = joined && joined > since && (joined.getMonth() !== since.getMonth() || joined.getFullYear() !== since.getFullYear())
  const from = later ? joined : since
  const asked = dateOf(raw.until) || dateOf(FALLBACK.until)
  const until = asked < from ? from : asked
  const days = daysBetween(from, until)
  const limit = days * 1440
  const minutes = Math.min(count(raw.minutes), limit)
  const cap = v => Math.min(v, minutes)

  const artists = (raw.artists || []).filter(Boolean).slice(0, 5).map(a => ({ name: word(a.name, T('unknown_artist')), img: a.img, key: a.key, track: a.track, minutes: cap(count(a.minutes)) }))
  const tracks = (raw.tracks || []).filter(Boolean).slice(0, 5).map(t => ({ title: word(t.title, T('untitled')), artist: word(t.artist, T('unknown_artist')), cover: t.cover, key: t.key, plays: count(t.plays) }))
  const r = raw.repeat
  const repeat = r && count(r.streak) >= 3 ? { title: word(r.title, T('untitled')), artist: word(r.artist, T('unknown_artist')), cover: r.cover, key: r.key, streak: count(r.streak, 999999), note: r.note } : null
  const at = raw.day && dateOf(raw.day.date)
  const day = at && count(raw.day.minutes) >= 10 && days >= 3 && at >= from && at <= until ? { at, minutes: cap(count(raw.day.minutes, 1440)), index: daysBetween(from, at) - 1 } : null
  const now = raw.nowPlaying
  const nowPlaying = now ? { title: word(now.title, T('untitled')), artist: word(now.artist, ''), cover: now.cover, key: now.key } : null

  return {
    year, since, from, until, days, minutes, artists, tracks, repeat, day, nowPlaying,
    joined: joined || null,
    late: !!later,
    partial: from.getMonth() > 0 || from.getDate() > 1,
    quiet: minutes < 30 || !artists.length || !tracks.length,
    stats: raw.stats || {}
  }
}

const namesOf = track => track.artists.map(a => a.name).join(', ')
const coverOf = track => track.cover?.url ?? null
const songFrom = track => track ? { key: track.id, title: track.title, artist: namesOf(track), cover: coverOf(track) } : null

function adapt(report) {
  const facts = report.facts
  const day = value => value ? String(value).slice(0, 10) : null
  const raw = {
    year: report.year,
    since: day(report.since),
    until: day(report.until),
    joined: day(report.joined),
    minutes: report.minutes,
    nowPlaying: songFrom(report.opener),
    artists: report.artists.map(a => ({ name: a.name, minutes: a.minutes, img: coverOf(a.track), key: a.track.id, track: a.track.title })),
    tracks: report.tracks.map(t => ({ ...songFrom(t.track), plays: t.plays })),
    repeat: facts.repeat ? { ...songFrom(facts.repeat.track), streak: facts.repeat.streak } : null,
    day: facts.day,
    stats: { romance: facts.romance, skips: facts.skips, loyal: facts.loyal, hours: facts.hours, waveFound: facts.found, shift: facts.shift && { ...facts.shift, from: genre(facts.shift.from), to: genre(facts.shift.to) }, genres: facts.genres?.map(genre) }
  }
  const opener = songFrom(report.opener ?? report.tracks[0]?.track)
  const pick = fact => songFrom(fact?.track) ?? songFrom(report.tracks[0]?.track) ?? opener
  const moods = {
    opener,
    habit: pick(facts.repeat),
    time: opener,
    taste: pick(facts.found),
    romance: pick(facts.romance),
    loyal: pick(facts.loyal),
    found: pick(facts.found),
    shift: pick(null)
  }
  return { ...normalize(raw), quiet: !report.available, moods }
}

const DATA = adapt(ENV.report)

const LAUNCH = new Date('2026-09-14T12:00:00')
const MONTHS = Array.from({ length: 12 }, (_, i) => monthName(i))
const SINCE = sinceMonth(DATA.from)
const MONTH_SPAN = DATA.until.getMonth() - DATA.from.getMonth() + 1

const spaced = n => Math.abs(n) < 10000 ? String(n) : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')

const LOGO = 'M25.5164 644C24.6789 644 24 644.701 24 645.566V656.894C24 658.094 25.2523 658.848 26.2632 658.257L30.5986 655.724C31.6094 655.133 32.8618 655.887 32.8618 657.087V658.434C32.8618 659.299 33.5407 660 34.3782 660H42.4836C43.3211 660 44 659.299 44 658.434V656.336C44 655.471 43.3211 654.77 42.4836 654.77H39.4178C38.5804 654.77 37.9014 654.068 37.9014 653.203V648.139C37.9014 646.939 36.6491 646.185 35.6383 646.776L31.3029 649.309C30.292 649.9 29.0397 649.146 29.0397 647.946V645.566C29.0397 644.701 28.3608 644 27.5233 644H25.5164Z'

const esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const lerp = (a, b, t) => a + (b - a) * t
const rand = (a, b) => a + Math.random() * (b - a)
const placeholder = name => {
  const hue = [...String(name)].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7)
  const letter = esc([...String(name).trim()][0] || '♪').toUpperCase()
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="hsl(${hue},38%,28%)"/><text x="200" y="200" dy=".35em" text-anchor="middle" font-family="system-ui,sans-serif" font-size="180" font-weight="700" fill="rgba(255,255,255,.85)">${letter}</text></svg>`)
}
const ROOT = ENV.root
const byId = id => ROOT.querySelector('#' + id)
const undo = []
const listen = (target, type, fn, options) => {
  target.addEventListener(type, fn, options)
  undo.push(() => target.removeEventListener(type, fn, options))
}
const art = (value, name) => IMG[value] || value || placeholder(name)
const jobs = new Map()
const ready = new Set()
const img = (value, name, haze = false) => {
  const src = art(value, name), late = jobs.has(value)
  const pic = more => `<img class="pic${more}" ${late ? 'data-src' : 'src'}="${esc(late ? value : src)}" data-alt="${esc(name)}" alt="">`
  return `<span class="ph${!late && (src.startsWith('data:') || ready.has(src)) ? ' in' : ''}">${pic('')}${haze ? pic(' haze') : ''}</span>`
}
const tag = (value, name, face = false) => `<span class="tag${face ? ' face' : ''}" aria-hidden="true">${img(value, name)}</span>`
const songTag = song => tag(song.cover, song.title)
const faceTag = name => {
  const artist = DATA.artists.find(a => a.name === name || name.startsWith(`${a.name}, `))
  return artist ? tag(artist.img, artist.name, true) : ''
}
listen(ROOT, 'load', e => {
  const holder = e.target.tagName === 'IMG' && e.target.closest('.ph')
  if (!holder) return
  ready.add(e.target.src)
  holder.classList.add('in')
}, true)
listen(ROOT, 'error', e => {
  const t = e.target
  if (t.tagName === 'IMG' && !t.src.startsWith('data:image/svg')) t.src = placeholder(t.dataset.alt || '')
}, true)
const buzz = p => { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(p) }

const EASE = {
  out: 'cubic-bezier(.16,1,.3,1)',
  back: 'cubic-bezier(.22,1,.36,1)',
  soft: 'cubic-bezier(.2,.9,.25,1)',
  inOut: 'cubic-bezier(.7,0,.2,1)',
  in: 'cubic-bezier(.6,0,.9,.4)'
}

const view = byId('view')
const stage = byId('stage')
let scale = 1

function el(parent, html) {
  const t = document.createElement('template')
  t.innerHTML = html.trim()
  const node = t.content.firstChild
  parent.appendChild(node)
  return node
}

class Scope {
  constructor() { this.dead = false; this.timers = new Set(); this.undo = []; this.frames = new Set() }
  after(ms, fn) {
    const t = { left: ms, fn }
    this.timers.add(t)
    return t
  }
  cancel(t) { this.timers.delete(t) }
  frame(fn) { this.frames.add(fn); return fn }
  stop(fn) { this.frames.delete(fn) }
  on(node, type, fn, opts) {
    node.addEventListener(type, fn, opts)
    this.undo.push(() => node.removeEventListener(type, fn, opts))
  }
  tick(dt, now) {
    for (const t of [...this.timers]) {
      t.left -= dt
      if (t.left <= 0 && this.timers.delete(t) && !this.dead) t.fn()
    }
    for (const f of [...this.frames]) if (!this.dead) f(dt, now)
  }
  dispose() {
    this.dead = true
    this.timers.clear()
    this.frames.clear()
    this.undo.forEach(f => f())
    this.undo = []
  }
}

function anim(node, frames, o = {}) {
  if (frames.some(f => f.transform)) node.style.willChange = 'transform'
  return node.animate(frames, { duration: 700, easing: EASE.out, fill: 'both', ...o })
}
const rise = (node, delay = 0, y = 34, duration = 800) => anim(node, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'translateY(0)' }], { delay, duration })
const pop = (node, delay = 0, duration = 700) => anim(node, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], { delay, duration })

function split(node, text) {
  node.textContent = ''
  const joined = /[\u0590-\u08FF\uFB1D-\uFEFC]/.test(text)
  const parts = joined ? [text] : window.Intl?.Segmenter ? [...new Intl.Segmenter().segment(text)].map(p => p.segment) : [...text]
  return parts.map(c => {
    const s = document.createElement('span')
    s.className = 'ch'
    s.textContent = c
    node.appendChild(s)
    return s
  })
}

function letters(node, text, delay = 0, step = 28, style = 'flip') {
  const from = { opacity: 0, transform: 'translateY(.35em)' }, to = { opacity: 1, transform: 'translateY(0)' }
  return split(node, text).map((c, i) => anim(c, [from, to], { delay: delay + i * step, duration: 750 }))
}

function fit(node, max, floor = .64) {
  const base = parseFloat(node.style.fontSize || getComputedStyle(node).fontSize)
  const width = () => node.scrollWidth
  if (width() <= max) return node
  node.style.fontSize = Math.max(base * floor, base * max / width()) + 'px'
  const words = node.lastChild?.nodeType === 3 ? node.lastChild : node
  const chars = window.Intl?.Segmenter ? [...new Intl.Segmenter().segment(words.textContent)].map(p => p.segment) : [...words.textContent]
  while (width() > max + 1 && chars.length > 1) {
    chars.pop()
    words.textContent = chars.join('').trimEnd() + '…'
  }
  return node
}

function measure(node) {
  const a = node.getBoundingClientRect(), s = view.getBoundingClientRect()
  return { x: (a.left - s.left) / scale, y: (a.top - s.top) / scale, w: a.width / scale, h: a.height / scale }
}

const cascade = page => [...page.children].forEach((child, i) => {
  [child, ...child.querySelectorAll('.ch')].forEach(node => node.getAnimations().forEach(a => a.cancel()))
  rise(child, 80 + i * 140, 18, 650)
})

const sheet = (root, cls = '') => {
  const page = el(root, `<div class="sheet ${cls}"></div>`)
  queueMicrotask(() => cascade(page))
  return page
}

const bind = value => String(value).replace(/(сколько|когда) ты(?= )/gi, '$1\u00a0ты').replace(/ (бы|ли|же)(?![а-яё])/g, '\u00a0$1').replace(/(^|[\s\u00a0(«])(в|с|к|о|у|и|а|на|по|за|из|от|до|не|со|во|без|для|мы) /giu, '$1$2\u00a0').replace(/(\d) (?=\S{1,9}(?:\s|$))/g, '$1\u00a0')

const squeeze = node => {
  queueMicrotask(() => {
    let size = parseFloat(getComputedStyle(node).fontSize)
    while (node.scrollWidth > node.clientWidth && size > 22) {
      node.style.fontSize = `${--size}px`
      node.style.lineHeight = 1.12
    }
    while (node.classList.contains('steady') && node.scrollHeight > 118 && size > 22) {
      node.style.fontSize = `${--size}px`
      node.style.lineHeight = 1.18
    }
    edge(node)
  })
  return node
}

const headline = (parent, lines, cls = '') => squeeze(el(parent, `<div class="t t-title x ${cls}">${esc(bind([lines].flat().join(' '))).replace(/([^\s\u00a0]+-[^\s\u00a0]+)/g, '<span class="whole">$1</span>')}</div>`))

const note = (parent, content, cls = 'dim', lead = '') => el(parent, `<div class="t t-note ${cls}">${lead}${esc(bind(content))}</div>`)

const label = (parent, content, cls = '', lead = '') => edge(el(parent, `<div class="t t-body x ellipsis ${cls}">${lead}${esc(content)}</div>`))

const alike = nodes => {
  const size = Math.min(...nodes.map(node => parseFloat(getComputedStyle(node).fontSize)))
  nodes.forEach(node => {
    node.style.fontSize = `${size}px`
    node.style.marginLeft = `${-ink(node).left}px`
  })
}

const pen = document.createElement('canvas').getContext('2d')
const ink = node => {
  const style = getComputedStyle(node), size = parseFloat(style.fontSize)
  pen.font = `${size}px LX`
  pen.letterSpacing = style.letterSpacing
  const box = pen.measureText(node.textContent)
  return { size, left: -box.actualBoundingBoxLeft, width: box.actualBoundingBoxLeft + box.actualBoundingBoxRight }
}

const edge = node => {
  node.style.marginLeft = `${-ink(node).left}px`
  return node
}

const flush = (node, max, floor) => {
  const { size, width } = ink(node)
  if (width > max) node.style.fontSize = `${Math.max(size * floor, size * max / width)}px`
  node.style.maxWidth = 'none'
  return edge(node)
}

function type(parent, size, content, o = {}) {
  const node = el(parent, `<div class="t t-${size} x ${o.cls ?? ''}">${esc(content)}</div>`)
  return flush(node, o.max ?? 365, size === 'hero' ? .2 : .4)
}

const row = (parent, name, share, label, lead) => {
  const node = el(parent, `<div class="row"><div class="pair x"><span>${esc(name)}</span><span class="dim">${esc(label)}</span></div><div class="meter"><i class="${lead ? 'real' : 'soft'}" style="width:${Math.max(11, share * 100)}%"></i></div></div>`)
  return node
}

function blobs(g, x, y, mark, layers) {
  for (const [r, color, phase] of layers) {
    g.beginPath()
    for (let i = 0; i <= 180; i++) {
      const a = i / 180 * Math.PI * 2, k = r * (1 + Math.sin(a * 3 + phase) * .09 + Math.sin(a * 5 - phase * .7) * .054)
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k)
    }
    g.closePath()
    g.fillStyle = color
    g.fill()
  }
  g.save()
  g.translate(x - mark / 2, y - mark * .4)
  g.scale(mark / 20, mark / 20)
  g.translate(-24, -644)
  g.fillStyle = '#c4e8a8'
  g.fill(new Path2D(LOGO))
  g.restore()
}

const KIT = (() => {
  const W = 413, H = 747, TAU = Math.PI * 2
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const out = v => 1 - Math.pow(1 - clamp(v, 0, 1), 3)
  const reveal = (t, from, span = .8) => out((t - from) / span)
  const seeded = n => () => (n = (n * 16807) % 2147483647) / 2147483647

  const label = (c, text, x, y, size, alpha = 1, align = 'center', color = '#fff') => {
    c.globalAlpha = clamp(alpha, 0, 1)
    c.fillStyle = color
    c.font = `${size}px LX`
    c.textAlign = align
    c.textBaseline = 'alphabetic'
    c.fillText(text, x, y)
    c.globalAlpha = 1
  }

  const disc = (c, x, y, r, color) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, Math.max(0, r), 0, TAU)
    c.fill()
  }

  const cover = (c, image, x, y, w, h = w, radius = 10) => {
    c.save()
    c.beginPath()
    c.roundRect(x, y, w, h, radius)
    c.fillStyle = '#17171a'
    c.fill()
    c.clip()
    if (image && image.naturalWidth) {
      const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight)
      c.drawImage(image, x + (w - image.naturalWidth * scale) / 2, y + (h - image.naturalHeight * scale) / 2, image.naturalWidth * scale, image.naturalHeight * scale)
    }
    c.restore()
  }

  const ridge = (c, values, t, { base, height, mark = -1 }) => {
    const last = values.length - 1
    const level = u => {
      const at = clamp(u, 0, 1) * last, i = Math.min(last - 1, Math.floor(at)), f = at - i, e = f * f * (3 - 2 * f)
      return values[i] + (values[i + 1] - values[i]) * e
    }
    const grow = reveal(t, 0, 1.4)
    const top = u => base - level(u) * height * grow
    const fill = c.createLinearGradient(0, base - height, 0, base)
    fill.addColorStop(0, 'rgba(255,255,255,.55)')
    fill.addColorStop(1, 'rgba(255,255,255,.04)')
    c.beginPath()
    c.moveTo(24, base)
    for (let i = 0; i <= 120; i++) c.lineTo(24 + i / 120 * (W - 48), top(i / 120))
    c.lineTo(W - 24, base)
    c.fillStyle = fill
    c.fill()
    if (mark >= 0) disc(c, 24 + mark / last * (W - 48), top(mark / last), 6 * reveal(t, 1.4), '#fff')
  }

  const partAt = hour => hour < 5 ? 0 : hour < 12 ? 1 : hour < 17 ? 2 : 3
  const phaseOf = hour => ['Night', 'Dawn', 'Day', 'Sunset'][partAt(hour)]
  const partOf = hour => T('part_of')[partAt(hour)]

  return { W, H, TAU, clamp, out, reveal, seeded, label, disc, cover, ridge, partAt, phaseOf, partOf }
})()

const COMPARE = (() => {
  const list = [
    ['titanic', 194, 'detail'], ['potter', 1179, 'day'], ['friends', 5200, 'cover'], ['football', 90, 'green', true],
    ['flight', 480, 'podium'], ['sleep', 480, 'day', true], ['war', 1980, 'cover'], ['eggs', 10, 'podium', true],
    ['sunrise', 93, 'detail', true], ['walk', 12, 'green', true], ['days', 1440, 'minutes', true], ['moon', 11718, 'minutes']
  ].map(([id, unit, bg, own]) => ({ id, unit, bg, word: own ? `cmp_${id}_word` : 'cmp_times' }))
  const count = (item, minutes) => Math.floor(minutes / item.unit)
  const word = (n, key) => P(key, n)
  const title = (item, minutes) => [P(item.id === 'days' ? 'cmp_days_head' : 'could', minutes), T(`cmp_${item.id}`)]
  const note = item => T(`cmp_${item.id}_note`)
  const pick = (minutes, wanted, last) => {
    const forced = list.find(item => item.id === wanted)
    if (forced && count(forced, minutes) >= 1) return forced
    const fits = list.filter(item => count(item, minutes) >= 2 && count(item, minutes) <= 20000)
    const fresh = fits.filter(item => item.id !== last)
    const from = fresh.length ? fresh : fits.length ? fits : list.filter(item => item.id === 'eggs')
    return from[Math.floor(Math.random() * from.length)]
  }
  return { list, count, word, title, note, pick }
})()

const RANK = (() => {
  const TIERS = {
    og: { title: 'rank_og', bg: 'gold', until: 30 },
    early: { title: 'rank_early', bg: 'green', until: 90 },
    fresh: { title: 'rank_fresh', bg: 'podium', until: Infinity }
  }

  function of(joined, launch) {
    const days = Math.round((joined - launch) / 864e5)
    const key = Object.keys(TIERS).find(name => days <= TIERS[name].until)
    const age = days >= 30 ? P('rank_months', Math.floor(days / 30)) : days > 0 ? P('rank_days', days) : null
    const lines = age ? [T('rank_when'), age] : T(days < 0 ? 'rank_before' : 'rank_day0')
    return { key, bg: TIERS[key].bg, title: T(TIERS[key].title), lines, since: T('rank_since', { date: dayMonth(joined) }) }
  }

  return { of }
})()

const audio = (() => {
  const BPM = 96, STEP = 60 / BPM / 4
  const CHORDS = [[57, 60, 64, 71], [53, 57, 60, 67], [48, 55, 60, 64], [55, 59, 62, 69]]
  const BASS = [33, 29, 36, 31]
  const LEAD = [76, 0, 0, 74, 72, 0, 69, 0, 72, 0, 0, 74, 71, 0, 67, 0]
  const MIXES = {
    intro: ['pad', 'pluck'], since: ['pad', 'pluck', 'hat'], minutes: ['pad', 'pluck', 'kick', 'snare', 'hat', 'bass'],
    projection: ['pad', 'pluck', 'hat', 'bass'], scratch: ['pad', 'bass', 'hat'], podium: ['pad', 'kick', 'bass', 'pluck', 'snare'],
    artists: ['pad', 'pluck', 'kick', 'bass', 'hat'], question: ['pad', 'pluck'], cover: ['pad', 'kick', 'snare', 'hat', 'bass', 'lead'],
    repeat: ['pad', 'kick', 'snare', 'hat', 'bass', 'pluck'], marquee: ['kick', 'snare', 'hat', 'bass'], daytitle: ['pad', 'bass', 'pluck'],
    date: ['pad', 'hat', 'pluck'], unpack: ['pad', 'kick', 'bass', 'hat'], guess: ['pad', 'pluck', 'bass'],
    tracks: ['pad', 'kick', 'snare', 'hat', 'bass', 'pluck'], summary: ['pad', 'kick', 'snare', 'hat', 'bass', 'pluck', 'lead'], quiet: ['pad', 'pluck']
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12)
  let ctx = null, master, delay, analyser, limiter, noise, timer = 0, step = 0, next = 0, mix = 'intro', held = false, last = {}
  let dead = false, deck = null, wanted = null, ticket = 0, failed = false, list = [], at = 0
  const cache = new Map()
  let heard = () => {}
  const buses = {}
  let muted = false
  try { muted = localStorage.getItem('wrapped-muted') === '1' } catch {}
  if (ENV.query.has('mute')) muted = true

  const gain = (to, value = 1) => {
    const g = ctx.createGain()
    g.gain.value = value
    g.connect(to)
    return g
  }
  const env = (to, t, peak, decay, attack = .005) => {
    const g = gain(to, 0)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(peak, t + attack)
    g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay)
    return g
  }
  const osc = (type, freq, to, t, length, detune = 0) => {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.detune.value = detune
    o.connect(to)
    o.start(t)
    o.stop(t + length)
    return o
  }
  const filter = (type, freq, to, q = 1) => {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    f.connect(to)
    return f
  }
  const hiss = (to, t, length) => {
    const s = ctx.createBufferSource()
    s.buffer = noise
    s.connect(to)
    s.start(t, Math.random())
    s.stop(t + length)
  }

  const voices = {
    kick(t, s) {
      if (s % 8 && s % 16 !== 10) return
      const o = osc('sine', 150, env(buses.kick, t, .75, .32), t, .36)
      o.frequency.exponentialRampToValueAtTime(46, t + .14)
    },
    snare(t, s) {
      if (s % 8 !== 4) return
      hiss(filter('bandpass', 1900, env(buses.snare, t, .32, .17), .8), t, .2)
    },
    hat(t, s) {
      if (s % 2) return
      hiss(filter('highpass', 8200, env(buses.hat, t, s % 4 === 2 ? .13 : .07, .045)), t, .06)
    },
    bass(t, s, bar) {
      if (![0, 3, 6, 8, 11, 14].includes(s)) return
      const f = hz(BASS[bar] + (s === 6 || s === 14 ? 12 : 0))
      const out = env(buses.bass, t, .3, .3, .012)
      osc('sine', f, out, t, .34)
      osc('triangle', f * 2, gain(out, .25), t, .34)
    },
    pad(t, s, bar) {
      if (s) return
      const length = STEP * 16
      const g = gain(filter('lowpass', 1500, buses.pad), 0)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(.04, t + .5)
      g.gain.setValueAtTime(.04, t + length - .3)
      g.gain.linearRampToValueAtTime(0, t + length + .4)
      for (const note of CHORDS[bar]) for (const cents of [-9, 9]) osc('sawtooth', hz(note), g, t, length + .5, cents)
    },
    pluck(t, s, bar) {
      if (![0, 3, 6, 10, 12, 14].includes(s)) return
      const note = CHORDS[bar][(s * 3 + bar) % 4] + 12
      const out = env(buses.pluck, t, .11, .26)
      osc('triangle', hz(note), out, t, .3)
      out.connect(delay)
    },
    lead(t, s, bar) {
      const note = LEAD[(bar % 2) * 8 + Math.floor(s / 2)]
      if (s % 2 || !note) return
      const out = env(buses.lead, t, .07, .42, .02)
      osc('square', hz(note), filter('lowpass', 2600, out), t, .5)
      out.connect(delay)
    }
  }

  function levels(time) {
    for (const name in buses) buses[name].gain.setTargetAtTime(MIXES[mix].includes(name) ? 1 : 0, time, .12)
  }

  function schedule() {
    while (next < ctx.currentTime + .18) {
      const s = step % 16, bar = Math.floor(step / 16) % 4
      for (const name in voices) if (MIXES[mix].includes(name)) voices[name](next, s, bar)
      step++
      next += STEP
    }
  }

  function build() {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return false
    ctx = new Context()
    analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    analyser.connect(ctx.destination)
    limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.ratio.value = 6
    limiter.connect(analyser)
    master = gain(limiter, 0)
    limiterIn = master
    delay = ctx.createDelay(1)
    delay.delayTime.value = STEP * 3
    const feedback = gain(delay, .34)
    delay.connect(filter('lowpass', 2400, feedback))
    delay.connect(gain(master, .5))
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    for (const name in voices) buses[name] = gain(master, 0)
    buses.fx = gain(master, 1)
    return true
  }

  const volume = () => muted ? 0 : .8
  const tracked = () => !!wanted && !failed

  const player = new Audio()
  player.preload = 'auto'
  player.setAttribute('playsinline', '')
  const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='
  const session = navigator.mediaSession
  const urls = []
  let unlocked = false, announced = false, previous = null, describe = () => null, category = null

  const mime = head => head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70 ? 'audio/mp4'
    : head[0] === 0x4f && head[1] === 0x67 ? 'audio/ogg'
    : head[0] === 0x1a && head[1] === 0x45 ? 'audio/webm'
    : 'audio/mpeg'

  async function decode(key, bytes, analyse) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime(new Uint8Array(bytes, 0, 12)) }))
    urls.push(url)
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
    const buffer = await new Offline(2, 1, 44100).decodeAudioData(bytes)
    const meta = await analyse(buffer)
    meta.curve ??= Uint8Array.from(atob(meta.level || ''), c => c.charCodeAt(0))
    const samples = buffer.getChannelData(0)
    let last = samples.length - 1
    while (last > 0 && Math.abs(samples[last]) < .012) last--
    const end = Math.min(buffer.duration, last / buffer.sampleRate + .25)
    const begin = Math.max(0, Math.min(meta.lead || 0, end - 1))
    const clips = [clip(buffer, Math.max(0, Math.min(meta.drop || begin, end - 1)), 30), clip(buffer, begin, 30)]
    return { key, url, meta, end, clips }
  }

  const queue = []
  let decoding = false

  async function pump() {
    if (decoding || !queue.length) return
    decoding = true
    const job = queue.shift()
    await decode(job.key, job.bytes, job.analyse).then(job.done, job.fail)
    decoding = false
    pump()
  }

  function load(key) {
    if (cache.has(key)) return cache.get(key)
    const job = ENV.loadTrack(key).then(({ bytes, analyse }) => new Promise((done, fail) => {
      queue[key === wanted?.key ? 'unshift' : 'push']({ key, bytes, analyse, done, fail })
      pump()
    }))
    job.catch(() => cache.delete(key))
    cache.set(key, job)
    return job
  }

  function hurry(key) {
    const at = queue.findIndex(job => job.key === key)
    if (at > 0) queue.unshift(...queue.splice(at, 1))
  }

  const RATE = 16000
  function clip(buffer, from, seconds) {
    const left = buffer.getChannelData(0), right = buffer.getChannelData(buffer.numberOfChannels - 1)
    const step = buffer.sampleRate / RATE, first = Math.floor(from * buffer.sampleRate)
    const data = new Float32Array(Math.max(1, Math.floor(Math.min(seconds * RATE, (left.length - first) / step))))
    for (let i = 0; i < data.length; i++) {
      const n = first + Math.floor(i * step)
      data[i] = (left[n] + right[n]) / 2 || 0
    }
    return { from, data }
  }

  const FADE = 1
  function handOver() {
    if (!deck || !ctx || ctx.state !== 'running' || muted || held || player.paused) return
    const now = player.currentTime
    for (const { from, data } of deck.clips) {
      const skip = Math.floor((now - from) * RATE)
      if (skip < 0 || skip >= data.length - RATE / 4) continue
      const part = data.subarray(skip, skip + RATE * FADE)
      const buffer = ctx.createBuffer(1, part.length, RATE)
      buffer.getChannelData(0).set(part)
      const source = ctx.createBufferSource()
      const level = ctx.createGain()
      level.gain.setValueAtTime(player.volume, ctx.currentTime)
      level.gain.linearRampToValueAtTime(0, ctx.currentTime + FADE)
      source.buffer = buffer
      source.connect(level)
      level.connect(ctx.destination)
      source.start()
      return
    }
  }

  let rising = 0
  function swell(target) {
    clearInterval(rising)
    const from = performance.now()
    player.volume = 0
    rising = setInterval(() => {
      const share = Math.min(1, (performance.now() - from) / (FADE * 700))
      player.volume = target * share
      if (share === 1) clearInterval(rising)
    }, 30)
  }

  const position = () => deck ? player.currentTime : 0
  const resume = () => player.play().catch(() => {})

  function announce(key) {
    const info = describe(key)
    if (!session || !info || !window.MediaMetadata) return
    if (!announced) previous = session.metadata
    announced = true
    session.metadata = new MediaMetadata({ title: info.title, artist: info.artist, artwork: info.cover ? [{ src: new URL(info.cover, location.href).href }] : [] })
    for (const [action, handler] of [['play', resume], ['pause', () => player.pause()], ['previoustrack', null], ['nexttrack', null], ['seekto', d => { if (d.seekTime != null) player.currentTime = d.seekTime }]]) {
      try { session.setActionHandler(action, handler) } catch {}
    }
  }

  function around() {
    if (!deck) return
    if (!deck.featured && advance()) return
    player.currentTime = deck.begin
    resume()
  }
  function settle(event) {
    if (!deck || deck.seek === null || player.readyState < 1) return
    const moving = event.type !== 'loadedmetadata' && !player.paused && player.readyState > 2
    if (moving && (player.currentTime >= deck.seek - .5 || deck.tries > 5)) return void (deck.seek = null)
    if (player.currentTime >= deck.seek - .5) return
    if (moving) deck.tries++
    player.currentTime = deck.seek
  }
  for (const name of ['loadedmetadata', 'canplay', 'playing', 'timeupdate']) player.addEventListener(name, settle)
  player.addEventListener('ended', around)
  player.addEventListener('timeupdate', () => {
    if (!deck) return
    if (player.currentTime >= deck.end) around()
    try { session?.setPositionState?.({ duration: player.duration, position: Math.min(player.currentTime, player.duration), playbackRate: 1 }) } catch {}
  })
  player.addEventListener('play', () => { if (session && deck) session.playbackState = 'playing' })
  player.addEventListener('pause', () => { if (session && deck) session.playbackState = 'paused' })

  function silence() {
    deck = null
    player.pause()
  }

  function play(track, featured) {
    const { meta, end } = track
    const begin = Math.max(0, Math.min(meta.lead || 0, end - 1))
    const start = featured ? Math.max(0, Math.min(meta.drop || begin, end - 1)) : begin
    handOver()
    deck = { key: track.key, meta, featured, begin, end, clips: track.clips, seek: start || null, tries: 0 }
    player.src = track.url
    swell(Math.max(0, Math.min(1, (meta.gain || 1) * .8)))
    player.muted = muted
    if (!held) resume()
    announce(track.key)
  }

  function advance() {
    if (at >= list.length - 1) return false
    at++
    cue(list[at])
    return true
  }

  let limiterIn
  const filterNode = to => {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.Q.value = .5
    f.connect(to)
    return f
  }

  function silenceSynth(value) {
    for (const name in voices) buses[name].gain.setTargetAtTime(value ? 0 : MIXES[mix].includes(name) ? 1 : 0, ctx.currentTime, .1)
    buses.fx.gain.value = value ? .4 : 1
    limiter.threshold.value = value ? -3 : -14
    limiter.ratio.value = value ? 14 : 6
  }

  function cue(key, featured = false) {
    if (!key) return
    failed = false
    wanted = { key, featured }
    const mine = ++ticket
    hurry(key)
    load(key).then(track => {
      if (mine !== ticket || !ctx) return
      if (!track.meta.usable) throw new Error('unusable')
      silenceSynth(true)
      if (deck?.key === key) return void (deck.featured = featured)
      play(track, featured)
      heard(key)
      if (list[at + 1]) load(list[at + 1]).catch(() => {})
    }).catch(() => {
      if (mine !== ticket || (featured && deck)) return
      if (advance()) return
      failed = true
      if (ctx) { silence(); silenceSynth(false) }
    })
  }

  const before = (list, t) => {
    let low = 0, high = list.length - 1, found = -1
    while (low <= high) {
      const mid = low + high >> 1
      if ((list[mid][0] ?? list[mid]) <= t) { found = mid; low = mid + 1 } else high = mid - 1
    }
    return found
  }
  const live = () => ctx && !held && !muted && ctx.state === 'running'
  const often = (key, gap) => {
    if (!live() || ctx.currentTime - (last[key] || 0) < gap) return false
    last[key] = ctx.currentTime
    return true
  }

  return {
    destroy() {
      dead = true
      clearInterval(timer)
      clearInterval(rising)
      queue.length = 0
      if (category) navigator.audioSession.type = category
      cache.clear()
      silence()
      player.removeAttribute('src')
      player.load()
      urls.forEach(url => URL.revokeObjectURL(url))
      if (session && announced) {
        session.metadata = previous
        session.playbackState = previous ? 'paused' : 'none'
        for (const action of ['play', 'pause', 'seekto']) try { session.setActionHandler(action, null) } catch {}
      }
      ctx?.close()
      ctx = null
    },
    unlock() {
      if (dead) return
      if (!unlocked) {
        unlocked = true
        if (navigator.audioSession) {
          category = navigator.audioSession.type
          navigator.audioSession.type = 'playback'
        }
        if (!deck) player.src = SILENCE
        resume()
      }
      if (ctx) {
        if (!held && ctx.state !== 'running') ctx.resume()
        if (deck && !held && player.paused) resume()
        return
      }
      if (!build()) return
      master.gain.setTargetAtTime(volume(), ctx.currentTime, .1)
      next = ctx.currentTime + .06
      for (const name in voices) buses[name].gain.value = !tracked() && MIXES[mix].includes(name) ? 1 : 0
      timer = setInterval(() => { if (!tracked() && !held && ctx.state === 'running') schedule() }, 30)
      ctx.resume()
      if (wanted) cue(wanted.key, wanted.featured)
    },
    scene(name) {
      mix = MIXES[name] ? name : 'intro'
      if (!ctx || tracked()) return
      levels(ctx.currentTime)
    },
    preload(key) { if (key) load(key).catch(() => {}) },
    async warm(keys) {
      const waiting = [...new Set(keys.filter(Boolean))]
      const next = async () => {
        while (waiting.length && !dead) await load(waiting.shift()).catch(() => {})
      }
      await Promise.all([next(), next(), next()])
    },
    describe(fn) { describe = fn },
    playlist(keys) {
      const fresh = [...new Set(keys.filter(Boolean))].slice(0, 3)
      if (!fresh.length || fresh.join() === list.join()) return
      list = fresh
      at = 0
      cue(list[0])
    },
    rewind() {
      list = []
      silence()
    },
    listen(fn) { heard = fn },
    feature(key) { cue(key, true) },
    pulse() {
      const quiet = { kick: 0, snare: 0, level: 0, live: false }
      if (!ctx || held || ctx.state !== 'running') return quiet
      const latency = ctx.outputLatency || ctx.baseLatency || 0
      if (!tracked()) {
        const age = (ctx.currentTime - latency) % (60 / BPM)
        return { kick: Math.exp(-age / .12), snare: 0, level: .45, live: true }
      }
      if (!deck) return quiet
      const t = position()
      const hit = list => {
        const i = before(list, t)
        return i < 0 ? 0 : list[i][1] * Math.exp(-(t - list[i][0]) / .13)
      }
      const steady = deck.meta.confidence >= .5
      const level = (deck.meta.curve[Math.max(0, Math.floor(t * 20))] || 0) / 255
      return { kick: steady ? hit(deck.meta.kicks) : 0, snare: steady ? hit(deck.meta.snares) : 0, level, live: true, steady }
    },
    toBeat() {
      if (!deck || !tracked() || held || ctx.state !== 'running' || deck.meta.confidence < .5) return 0
      const t = position()
      const beat = deck.meta.beats[before(deck.meta.beats, t) + 1]
      return beat === undefined || beat - t > .8 ? 0 : beat - t
    },
    pause(value) {
      held = value
      if (deck) value ? player.pause() : resume()
      if (ctx) value ? ctx.suspend() : ctx.resume()
    },
    mute(value) {
      muted = value ?? !muted
      try { localStorage.setItem('wrapped-muted', muted ? '1' : '0') } catch {}
      player.muted = muted
      if (master) master.gain.setTargetAtTime(volume(), ctx.currentTime, .05)
      return muted
    },
    get muted() { return muted },
    tick(pitch = 0) {
      if (tracked() || !often('tick', .035)) return
      const t = ctx.currentTime
      osc('sine', hz(84 + pitch), env(buses.fx, t, .07, .06), t, .08)
    },
    scratch() {
      if (!often('scratch', .05)) return
      const t = ctx.currentTime
      hiss(filter('bandpass', 2600 + Math.random() * 2200, env(buses.fx, t, .1, .06), 2), t, .08)
    },
    hit(power = 1) {
      if (tracked() || !often('hit', .25)) return
      const t = ctx.currentTime
      const boom = osc('sine', 110, env(buses.fx, t, .3 * Math.min(1.5, power), .6), t, .7)
      boom.frequency.exponentialRampToValueAtTime(38, t + .5)
      for (const [i, note] of [81, 84, 88].entries()) osc('triangle', hz(note), env(buses.fx, t + i * .06, .07, .5), t + i * .06, .6)
    },
    probe() {
      if (!ctx) return { state: 'off', rms: 0, peak: 0 }
      const data = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(data)
      let sum = 0, peak = 0
      for (const v of data) { sum += v * v; peak = Math.max(peak, Math.abs(v)) }
      return { state: ctx.state, rms: +Math.sqrt(sum / data.length).toFixed(4), peak: +peak.toFixed(3), mix, step, track: tracked() && deck ? deck.key : null, playing: !player.paused, title: session?.metadata?.title ?? null, position: +position().toFixed(3), list, at }
    }
  }
})()

const RIBBON = [[743, 202], [-14, 334], [909, 251], [-99, 575], [909, 462], [209, 662]]
const RIBBON_B = [[361, -78], [-50, 156], [451, 9], [-96, 583], [451, 383], [71, 736]]
const RIBBON_C = [[741, -56], [-23, 184], [909, 33], [-109, 620], [909, 416], [202, 777]]
const NOBLOB = [207, 300, 200, 0]

const BG = {
  intro: { pts: RIBBON_C, c: '#4701a8', a: .85, w: 120, soft: 60, b1: [330, 140, 230, .55], c1: '#07693b', b2: [40, 560, 220, .5], c2: '#a80300' },
  minutes: { pts: RIBBON_B, c: '#3d5030', a: 1, w: 134, soft: 90, b1: [207, 310, 210, .25], c1: '#4d6a33', b2: NOBLOB, c2: '#000000' },
  scratch: { pts: RIBBON_B, c: '#314028', a: .95, w: 150, soft: 100, b1: [207, 290, 200, .2], c1: '#66824a', b2: NOBLOB, c2: '#000000' },
  podium: { pts: RIBBON_B, c: '#55594a', a: .85, w: 120, soft: 110, b1: [207, 110, 260, .65], c1: '#5d604e', b2: NOBLOB, c2: '#000000' },
  artists: { pts: RIBBON, c: '#253a67', a: 1, w: 131, soft: 45, b1: [207, 90, 240, .5], c1: '#253a67', b2: NOBLOB, c2: '#000000' },
  question: { pts: RIBBON, c: '#2a4478', a: 1, w: 131, soft: 45, b1: NOBLOB, c1: '#000000', b2: NOBLOB, c2: '#000000' },
  cover: { pts: RIBBON, c: '#b00400', a: 1, w: 150, soft: 60, b1: [207, 310, 250, .75], c1: '#a80300', b2: NOBLOB, c2: '#000000' },
  repeat: { pts: RIBBON, c: '#8c0502', a: .9, w: 131, soft: 60, b1: [60, 380, 200, .35], c1: '#a80300', b2: NOBLOB, c2: '#000000' },
  day: { pts: RIBBON, c: '#36067a', a: 1, w: 131, soft: 45, b1: NOBLOB, c1: '#000000', b2: NOBLOB, c2: '#000000' },
  date: { pts: RIBBON_C, c: '#06406a', a: .5, w: 170, soft: 150, b1: [280, 330, 330, .95], c1: '#06406a', b2: [40, 190, 230, .9], c2: '#55600a' },
  green: { pts: RIBBON_C, c: '#05693a', a: .75, w: 140, soft: 130, b1: [300, 180, 330, .85], c1: '#065f36', b2: [120, 520, 270, .65], c2: '#06573a' },
  pistachio: { pts: RIBBON_C, c: '#668649', a: .88, w: 150, soft: 130, b1: [290, 190, 340, .9], c1: '#759857', b2: [110, 530, 290, .75], c2: '#5c7a43' },
  dig: { pts: RIBBON, c: '#0a4a30', a: .55, w: 150, soft: 90, b1: [207, 660, 300, .45], c1: '#05693a', b2: NOBLOB, c2: '#000000' },
  detail: { pts: RIBBON_C, c: '#26392c', a: .5, w: 150, soft: 130, b1: [207, 400, 300, .7], c1: '#3b5140', b2: NOBLOB, c2: '#000000' },
  list: { pts: RIBBON_B, c: '#1e5a56', a: .95, w: 130, soft: 80, b1: [130, 130, 260, .65], c1: '#1e5a56', b2: NOBLOB, c2: '#000000' },
  since: { pts: RIBBON_C, c: '#3d5030', a: .7, w: 140, soft: 110, b1: [300, 150, 260, .5], c1: '#07693b', b2: [60, 520, 240, .35], c2: '#4d6a33' },
  projection: { pts: RIBBON, c: '#253a67', a: .85, w: 131, soft: 70, b1: [207, 300, 240, .45], c1: '#2a4478', b2: NOBLOB, c2: '#000000' },
  hourNight: { pts: RIBBON, c: '#36067a', a: 1, w: 150, soft: 80, b1: [70, 190, 240, .6], c1: '#36067a', b2: NOBLOB, c2: '#000000' },
  hourDawn: { pts: RIBBON, c: '#8a3410', a: .95, w: 150, soft: 90, b1: [110, 370, 250, .75], c1: '#9a4a12', b2: NOBLOB, c2: '#000000' },
  hourDay: { pts: RIBBON_C, c: '#56702c', a: .85, w: 150, soft: 120, b1: [290, 230, 290, .85], c1: '#667f30', b2: NOBLOB, c2: '#000000' },
  hourSunset: { pts: RIBBON, c: '#a80300', a: 1, w: 150, soft: 80, b1: [330, 360, 250, .75], c1: '#b00400', b2: NOBLOB, c2: '#000000' },
  gold: { pts: RIBBON, c: '#6e4f10', a: .95, w: 160, soft: 90, b1: [207, 300, 260, .8], c1: '#8a6616', b2: NOBLOB, c2: '#000000' },
  summary: { pts: RIBBON_B, c: '#1e58a8', a: 1, w: 134, soft: 75, b1: [207, 90, 260, .7], c1: '#1e58a0', b2: NOBLOB, c2: '#000000' }
}

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
const flat = p => [...p.pts.flat(), ...rgb(p.c), p.a, p.w, p.soft, ...p.b1, ...rgb(p.c1), ...p.b2, ...rgb(p.c2)]

const background = (() => {
  const canvas = byId('bg')
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true })
  let current = flat(BG.intro), target = current, pulse = 0, loc = null

  function init() {
    const shader = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const program = gl.createProgram()
    gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'))
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
precision mediump float;
uniform vec2 res;
uniform float dy,time,alpha,width,soft;
uniform vec2 p[6];
uniform vec3 col,c1,c2;
uniform vec4 b1,b2;
float seg(vec2 q,vec2 a,vec2 b){vec2 d=b-a;float h=clamp(dot(q-a,d)/dot(d,d),0.,1.);return length(q-a-d*h);}
void main(){
  vec2 s=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)*(413./res.x);
  vec2 q=s-vec2(0.,dy);
  q+=vec2(sin(q.y*.011+time*.7),cos(q.x*.013+time*.55))*11.;
  float d=1e5;
  for(int i=0;i<5;i++){d=min(d,seg(q,p[i],p[i+1]));}
  vec3 o=vec3(.047);
  float band=(1.-smoothstep(width*.5-soft*.6,width*.5+soft*.6,d))*alpha;
  o=mix(o,col*.93+vec3(.003),band);
  float k1=exp(-2.6*pow(length(q-b1.xy-vec2(sin(time*.6),cos(time*.47))*22.)/b1.z,2.))*b1.w;
  o=mix(o,c1,k1);
  float k2=exp(-2.6*pow(length(q-b2.xy-vec2(cos(time*.51),sin(time*.66))*26.)/b2.z,2.))*b2.w;
  o=mix(o,c2,k2);
  float fade=1.-smoothstep(.56,.97,q.y/747.);
  o=mix(vec3(.047),o,fade);
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  gl_FragColor=vec4(o+(n-.5)/160.,1.);
}`))
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const a = gl.getAttribLocation(program, 'p')
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    loc = {}
    for (const n of ['res', 'dy', 'time', 'alpha', 'width', 'soft', 'p', 'col', 'c1', 'c2', 'b1', 'b2']) loc[n] = gl.getUniformLocation(program, n)
  }

  if (gl) {
    init()
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); loc = null })
    canvas.addEventListener('webglcontextrestored', init)
  }

  return {
    set(name) { target = flat(BG[name]) },
    draw(dt, now) {
      const k = 1 - Math.pow(.0025, dt / 1000)
      current = current.map((v, i) => lerp(v, target[i], k))
      if (!loc) return
      const c = current
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(loc.res, canvas.width, canvas.height)
      gl.uniform1f(loc.dy, view.offsetTop)
      gl.uniform1f(loc.time, now / 1000)
      gl.uniform2fv(loc.p, c.slice(0, 12))
      gl.uniform3fv(loc.col, c.slice(12, 15))
      gl.uniform1f(loc.alpha, c[15])
      gl.uniform1f(loc.width, c[16])
      gl.uniform1f(loc.soft, c[17])
      gl.uniform4f(loc.b1, c[18], c[19], c[20], c[21])
      gl.uniform3fv(loc.c1, c.slice(22, 25))
      gl.uniform4fv(loc.b2, c.slice(25, 29))
      gl.uniform3fv(loc.c2, c.slice(29, 32))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  }
})()

const SCENES = []

const text = (root, top, size, content, o = {}) => {
  const { x, cls = 'x', lh = Math.round(size * 1.2), share, free, lead = '' } = o
  const pos = x === undefined ? 'left:0;width:413px;text-align:center' : `left:${x}px`
  const node = el(root, `<div class="abs ${cls}" ${share ? `data-share="${share}"` : ''} style="${pos};top:${Math.round(top - lh / 2)}px;font-size:${size}px;line-height:${lh}px;white-space:nowrap">${lead}${esc(content)}</div>`)
  if (x !== undefined && !free) fit(node, o.max ?? 393 - x)
  else if (x === undefined) {
    while (node.scrollWidth > (o.max ?? 413) || measureText(node) > (o.max ?? 377)) {
      const now = parseFloat(node.style.fontSize)
      if (now <= size * .6) break
      node.style.fontSize = `${now - 1}px`
    }
  }
  return node
}

const measureText = node => {
  const range = document.createRange()
  range.selectNodeContents(node)
  return range.getBoundingClientRect().width / (node.getBoundingClientRect().width / node.offsetWidth || 1)
}

SCENES.push({
  id: 'intro', chapter: 0, bg: 'intro', auto: 0,
  build(root, s, api) {
    const own = [...DATA.artists.map(a => [a.img, a.name]), ...[...DATA.tracks, DATA.repeat, ...Object.values(DATA.moods)].filter(Boolean).map(t => [t.cover, t.title])]
    const covers = [...new Map(own.map(([v, n]) => [art(v, n), [v, n]])).values()].slice(0, 7)
    const world = el(root, `<div class="abs hit" data-hit data-drag style="left:0;top:calc(72px + var(--safe-t,0px) - var(--dy,0px));bottom:calc(219px + var(--safe-b,0px) - var(--below,0px));width:413px;perspective:850px;touch-action:none"></div>`)
    const spinner = el(world, `<div class="abs" style="left:206px;top:50%;transform-style:preserve-3d"></div>`)
    const tiles = covers.map((c, i) => {
      const t = el(spinner, `<div class="abs" style="left:-62px;top:-62px;width:124px;height:124px;border-radius:20px;overflow:hidden">${img(...c)}</div>`)
      return t
    })
    let angle = 0, speed = .035, radius = 40, down = null
    s.frame((dt, now) => {
      radius = lerp(radius, 158, 1 - Math.pow(.02, dt / 1000))
      if (!down) { angle += speed * dt; speed = lerp(speed, .022, .03) }
      spinner.style.transform = `rotateX(-9deg) rotateZ(-6deg)`
      tiles.forEach((t, i) => {
        const a = angle + i * 360 / tiles.length
        const depth = Math.cos(a * Math.PI / 180)
        t.style.transform = `rotateY(${a}deg) translateZ(${radius}px) translateY(${Math.sin(now / 600 + i) * 7}px)`
        t.style.opacity = .25 + .75 * clamp((depth + 1) / 1.6, 0, 1)
      })
    })
    s.on(world, 'pointerdown', e => { down = e.clientX; world.setPointerCapture(e.pointerId) })
    s.on(world, 'pointermove', e => {
      if (down === null) return
      const d = (e.clientX - down) / scale
      down = e.clientX
      angle += d * .6
      speed = clamp(d * .03, -.6, .6)
    })
    s.on(world, 'pointerup', () => { down = null })
    s.on(world, 'pointercancel', () => { down = null })
    anim(world, [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 1300 })

    const page = sheet(root)
    type(page, 'big', T('intro_title', { year: DATA.year }), { cls: 'foot' })
    if (!DATA.partial) note(page, T('intro_full'), 'dim gap-s')
    const cta = el(page, `<button class="cta x hit gap-cta" data-hit>${esc(T('intro_go'))}</button>`)
    s.on(cta, 'click', () => {
      buzz(20)
      api.next()
    })
  }
})

SCENES.push({
  id: 'scratch', chapter: 1, bg: 'scratch', auto: 0,
  when: () => !DATA.quiet,
  build(root, s, api) {
    const n = DATA.artists.length
    headline(sheet(root), [T('scratch_hint'), n > 1 ? T('scratch_top', { n }) : T('scratch_one')])

    const W = 365, H = 424, GAP = 4, REACH = 44
    const rows = [[1], [1, 1], [1, 2], [2, 2], [2, 3]][n - 1]
    const height = (H - GAP * (rows.length - 1)) / rows.length
    const wall = el(root, `<div class="wall hit" data-hit data-drag></div>`)
    const spots = rows.flatMap((count, line) => Array.from({ length: count }, (_, i) => {
      const width = (W - GAP * (count - 1)) / count
      return { x: i * (width + GAP), y: line * (height + GAP), w: width, h: height }
    }))
    const order = [...Array(n).keys()].sort((a, b) => (a * 7 + 3) % 5 - (b * 7 + 3) % 5)
    spots.forEach((spot, i) => {
      const artist = DATA.artists[order[i]]
      el(wall, `<div class="abs" data-share="av${order[i]}" style="left:${spot.x}px;top:${spot.y}px;width:${spot.w}px;height:${spot.h}px;overflow:hidden">${img(artist.img, artist.name)}</div>`)
    })
    let done = false, touched = false, last = null, moves = 0
    const veil = raster(s, wall, W, H, spots.map((spot, i) => ({ ...spot, src: DATA.artists[order[i]].img, name: DATA.artists[order[i]].name })), { peek: (d, age) => {
      if (touched || done || age < 1100 || age > 3300) return false
      const at = (age - 1100) / 2200
      return Math.hypot(d.x - W * (.2 + .6 * at), d.y - H * (.62 - .24 * Math.sin(at * Math.PI))) < REACH
    } })
    const { dots } = veil

    const reveal = () => {
      if (done) return
      done = true
      veil.open(...last || [W / 2, H / 2])
      buzz([20, 40, 30])
      audio.feature(DATA.artists[n - 1].key)
      s.after(1500, () => api.next())
    }
    const erase = (x, y) => {
      if (done) return
      const [px, py] = last || [x, y], far = Math.hypot(x - px, y - py) || 1
      for (const d of dots) {
        if (d.goal) continue
        const along = clamp(((d.x - px) * (x - px) + (d.y - py) * (y - py)) / (far * far), 0, 1)
        if (Math.hypot(d.x - px - (x - px) * along, d.y - py - (y - py) * along) < REACH) d.goal = 1
      }
      last = [x, y]
      audio.scratch()
      if (++moves % 6 === 0) buzz(4)
      if (dots.filter(d => d.goal).length > dots.length * .42) reveal()
    }
    const point = e => {
      const area = wall.getBoundingClientRect()
      return [(e.clientX - area.left) / area.width * W, (e.clientY - area.top) / area.height * H]
    }
    s.on(wall, 'pointerdown', e => { touched = true; wall.setPointerCapture(e.pointerId); last = null; erase(...point(e)) })
    s.on(wall, 'pointermove', e => { if (e.buttons && last) erase(...point(e)) })
    s.after(9000, () => { if (!touched) reveal() })
    s.after(20000, reveal)
  }
})

SCENES.push({
  id: 'podium', chapter: 1, bg: 'podium', auto: 0,
  when: () => !DATA.quiet,
  build(root, s, api) {
    const n = DATA.artists.length
    let index = n - 1, words = null
    const slots = DATA.artists.map((a, i) => {
      const slot = el(root, `<div class="avatar-pos"></div>`)
      el(slot, `<div class="round-img" data-share="av${i}" style="width:264px;height:264px">${img(a.img, a.name, true)}</div>`)
      return slot
    })
    const place = i => {
      const off = i - index
      const [x, y, d, o] = off === 0 ? [207, 310, 264, 1] : off === 1 ? [-62, 168, 190, .4] : off === -1 ? [458, 176, 190, .4] : off > 0 ? [-330, 120, 150, 0] : [740, 130, 150, 0]
      slots[i].style.transform = `translate(${x - 132}px,${y - 132}px) scale(${d / 264})`
      slots[i].style.opacity = o
      slots[i].style.zIndex = off === 0 ? 3 : 1
      slots[i].querySelector('.haze').style.opacity = off < 0 ? 1 : 0
    }

    const draw = direction => {
      slots.forEach((_, i) => place(i))
      const a = DATA.artists[index]
      if (words) {
        const old = words
        old.classList.add('step-out')
        anim(old, [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: `translateX(${70 * direction}px)` }], { duration: 260, easing: 'ease-in' }).onfinish = () => old.remove()
      }
      words = el(root, `<div class="abs" style="left:0;top:0;width:413px;height:747px;pointer-events:none"></div>`)
      const page = sheet(words)
      label(page, T('podium_place', { n: index + 1 }), 'pale foot')
      headline(page, a.name)
      note(page, P('podium_minutes', a.minutes), 'dim gap-s')
      api.step(n - 1 - index, n)
      audio.feature(a.key)
      const coming = DATA.artists[index - 1]?.key
      s.after(1100, () => audio.preload(coming))
      if (index === 0) buzz([30, 50, 60])
      else {
        audio.tick((n - index) * 4)
        buzz(8)
      }
    }
    const show = i => {
      const direction = i > index ? 1 : -1
      index = i
      draw(direction)
    }
    slots.forEach((_, i) => { slots[i].style.transition = 'none'; place(i) })
    root.offsetWidth
    slots.forEach(t => t.style.transition = '')
    draw(-1)
    return {
      next() { if (index === 0) return false; show(index - 1); return true },
      prev() { if (index === n - 1) return false; show(index + 1); return true }
    }
  }
})

SCENES.push({
  id: 'repeat', chapter: 2, bg: 'repeat', auto: 8000,
  when: () => !DATA.quiet && !!DATA.repeat,
  build(root, s) {
    const r = DATA.repeat, streak = r.streak
    audio.feature(r.key)
    const many = Math.min(streak, 35), columns = Math.min(many, many <= 4 ? 2 : many <= 12 ? 3 : 5), rows = Math.ceil(many / columns)
    const [cellSize, across, down] = many <= 4 ? [172, 186, 186] : many <= 12 ? [84, 98, 93] : [Math.min(74, 365 / rows) - 9, 74, Math.min(74, 365 / rows)]
    const side = 365, half = side / 2
    const page = sheet(root)
    const stack = el(page, '<div class="stack"></div>')
    const cells = Array.from({ length: many }, (_, i) => el(stack, `<div class="abs" style="left:0;top:0;overflow:hidden;opacity:0;pointer-events:none;z-index:${i + 1}">${img(r.cover, r.title)}</div>`))
    let age = 0
    const lay = () => cells.forEach((cell, i) => {
      const born = 1 - Math.pow(1 - clamp(Math.pow(clamp((age - 200) / 2400, 0, 1), 1.5) * many - i, 0, 1), 3)
      const t = clamp((age - 3200 - i * 14) / 800, 0, 1)
      const merge = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
      const x = half + (i % columns - (columns - 1) / 2) * across, y = half + (Math.floor(i / columns) - (rows - 1) / 2) * down
      const size = cellSize + (side - cellSize) * merge, scale = .5 + .5 * born
      cell.style.width = cell.style.height = `${size}px`
      cell.style.borderRadius = `${10 + 14 * merge}px`
      cell.style.opacity = born
      cell.style.transform = `translate(${x + (half - x) * merge - size / 2}px,${y + (half - y) * merge - size / 2}px) scale(${scale})`
    })
    lay()
    s.frame(dt => { age += dt; lay() })
    s.after(4000, () => buzz([20, 40, 40]))
    const count = type(page, 'big', P('times', streak), { cls: 'under foot' })
    count.style.marginLeft = 0
    tally(s, count, streak, 2400, v => P('times', v))
    note(page, T('repeat_row', { note: r.note || T(streak < 10 ? 'repeat_low' : streak < 100 ? 'repeat_mid' : 'repeat_high') }), 'under')
    label(page, r.title, 'under gap-s', songTag(r))
    note(page, r.artist, 'dim under', faceTag(r.artist))
  }
})

SCENES.push({
  id: 'daytitle', chapter: 3, bg: 'day', auto: 4600,
  when: () => !DATA.quiet && !!DATA.day,
  build(root) {
    const page = sheet(root)
    headline(page, T('day_sub'))
    const words = T('day_big').map((word, i) => type(page, 'hero', word, { cls: i ? '' : 'foot' }))
    alike(words)
    words.forEach(node => { node.style.lineHeight = .98 })
  }
})

SCENES.push({
  id: 'date', chapter: 3, bg: 'date', auto: 0,
  when: () => !DATA.quiet && !!DATA.day,
  build(root, s, api) {
    const d = DATA.day, total = DATA.days
    const hours = Math.floor(d.minutes / 60), mins = d.minutes % 60
    const spent = [hours && T('hours_short', { n: hours }), mins && T('minutes_short', { n: mins })].filter(Boolean).join(' ')
    const page = sheet(root)
    headline(page, [T('day_played'), spent])
    const count = counter(page, 236)
    const month = type(page, 'unit', '\u00a0', { cls: 'under gap-m' })
    month.style.marginLeft = 0
    let step = 0
    const show = (at, settled) => {
      count(at.getDate(), settled)
      month.textContent = dayMonth(at).replace(/\s*\d+\S*\s*/, '')
    }
    const spin = () => {
      if (step >= 14) {
        show(d.at, true)
        buzz(30)
        return
      }
      show(new Date(DATA.from.getTime() + Math.floor(rand(0, total)) * 864e5))
      audio.tick(step % 5)
      buzz(3)
      s.after(60 + step * step * .8, spin)
      step++
    }
    spin()
    api.dwell(7000)
  }
})

SCENES.push({
  id: 'unpack', chapter: 4, bg: 'pistachio', auto: 0,
  when: () => !DATA.quiet && DATA.tracks.length > 1,
  build(root, s, api) {
    const n = DATA.tracks.length
    const page = sheet(root)
    headline(page, T('unpack_title', { n }))
    const hint = note(page, T('unpack_hint'), 'dim gap-s')
    const SIDE = 260, CARD = 186
    const zone = el(root, '<div class="crate hit" data-hit data-drag></div>')
    const fan = FANS[n - 1]
    const pose = ([x, y, r], e = 0) => `translate(${x * (1 + e * .16)}px,${y - e * 58}px) rotate(${r * (1 + e * .35)}deg)`
    const cards = DATA.tracks.map((t, i) => {
      const spot = fan[i]
      const card = el(zone, `<div class="abs" style="left:${(SIDE - CARD) / 2}px;top:${(SIDE - CARD) / 2}px;width:${CARD}px;height:${CARD}px;z-index:${spot[3]}"><div data-share="tr${i}" class="record">${img(t.cover, t.title)}</div></div>`)
      anim(card, [{ opacity: 0, transform: 'translateY(0)' }, { opacity: 1, transform: pose(spot) }], { delay: 650 + i * 60, duration: 650, easing: EASE.back })
      return { card, spot }
    })
    const pack = mixCover(zone, SIDE, DATA.tracks[0], 'WRAPPED', DATA.year)
    const entry = anim(pack, [{ opacity: 0, transform: 'translateY(60px)' }, { opacity: 1, transform: 'translateY(0)' }], { delay: 300, duration: 650 })
    const arrow = el(zone, `<div class="abs" style="left:${SIDE / 2 - 15}px;top:-100px;width:30px;height:38px;pointer-events:none"><svg width="30" height="38" viewBox="0 0 30 38" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 16 15 8l8 8M7 30l8-8 8 8"/></svg></div>`)
    const bounce = anim(arrow, [{ transform: 'translateY(5px)', opacity: .35 }, { transform: 'translateY(-5px)', opacity: 1 }], { duration: 700, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' })

    const REACH = 170
    let p = 0, goal = 0, down = null, opened = false, touched = false, speed = 0, glide = null, seen = null
    const open = pace => {
      if (opened || glide) return
      bounce.cancel()
      arrow.remove()
      down = null
      touched = true
      glide = { from: p, age: 0, time: clamp((1 - p) * REACH / Math.max(pace, .5), 120, 420) }
      buzz([30, 40, 50])
    }
    const leave = () => {
      opened = true
      entry.cancel()
      anim(pack, [{ transform: 'translateY(12px)', opacity: 1 }, { transform: 'translateY(260px)', opacity: 0 }], { duration: 380, easing: EASE.in })
      api.next()
    }
    s.frame(dt => {
      if (opened) return
      if (glide) {
        glide.age += dt
        const share = clamp(glide.age / glide.time, 0, 1)
        p = glide.from + (1 - glide.from) * (1 - Math.pow(1 - share, 2))
      } else p += (goal - p) * (1 - Math.pow(down ? .55 : .86, dt / 16.7))
      if (!touched) return
      entry.cancel()
      const e = p * p * (3 - 2 * p)
      cards.forEach(({ card, spot }) => {
        card.getAnimations().forEach(a => a.cancel())
        card.style.transform = pose(spot, e)
      })
      pack.style.transform = `translateY(${p * 12}px)`
      hint.getAnimations().forEach(a => a.cancel())
      hint.style.opacity = clamp(1 - p * 1.6, 0, 1)
      arrow.style.visibility = p > .04 ? 'hidden' : ''
      if (glide && glide.age >= glide.time) leave()
    })
    const travel = e => Math.hypot(e.clientX - down[0], e.clientY - down[1]) / scale
    s.on(zone, 'pointerdown', e => {
      if (glide) return
      down = [e.clientX, e.clientY]
      seen = { at: e.timeStamp, d: 0 }
      speed = 0
      touched = true
      zone.setPointerCapture(e.pointerId)
      zone.style.cursor = 'grabbing'
    })
    s.on(zone, 'pointermove', e => {
      if (!down) return
      const d = travel(e), gap = e.timeStamp - seen.at
      if (gap > 0) speed = speed * .5 + (d - seen.d) / gap * .5
      seen = { at: e.timeStamp, d }
      goal = clamp(d / REACH, 0, 1)
      if (goal >= 1 || (speed > 1.1 && d > 40)) open(speed)
    })
    const release = e => {
      if (!down) return
      const fresh = e.timeStamp - seen.at < 90 ? speed : 0
      down = null
      zone.style.cursor = 'grab'
      if (goal > .45 || (fresh > .5 && goal > .1)) open(fresh)
      else if (goal < .05) { goal = .4; buzz(8); s.after(220, () => { if (!down && !glide) goal = 0 }) }
      else goal = 0
    }
    s.on(zone, 'pointerup', release)
    s.on(zone, 'pointercancel', release)
    s.after(11000, () => { if (!down) { touched = true; open(.5) } })
  }
})

const TILE_SPOTS = [
  [[132, 250, 150]],
  [[52, 190, 140], [222, 340, 140]],
  [[57, 170, 118], [240, 250, 118], [90, 385, 118]],
  [[50, 170, 112], [250, 190, 112], [52, 370, 112], [240, 392, 112]],
  [[57, 177, 96], [181, 234, 103], [284, 138, 96], [49, 345, 103], [251, 397, 103]]
]

SCENES.push({
  id: 'tracks', chapter: 4, bg: 'pistachio', auto: 8000,
  when: () => !DATA.quiet,
  build(root, s, api) {
    audio.feature(DATA.tracks[0]?.key)
    const n = DATA.tracks.length
    let order = DATA.tracks.map((_, i) => i)
    const heroInfo = el(root, `<div class="abs" style="left:0;top:0;pointer-events:none"></div>`)
    const roomy = n <= 3
    const rowTops = roomy ? [352, 444] : [322, 377, 432, 489]
    const small = roomy ? 56 : 37
    const items = DATA.tracks.map((t, i) => {
      const cover = el(root, `<div class="abs hit" data-hit data-share="tr${i}" style="border-radius:8px">${img(t.cover, t.title)}</div>`)
      const row = el(root, `<div class="abs hit" data-hit style="left:14px;width:385px;height:52px"></div>`)
      const badge = el(row, `<div class="abs badge x" style="left:7px;top:5px;width:43px;height:43px;font-size:16px">#${i + 1}</div>`)
      const title = el(row, `<div class="abs x" style="left:${n <= 3 ? 136 : 118}px;top:5px;font-size:17px;line-height:23px;white-space:nowrap">${esc(t.title)}</div>`)
      const artist = el(row, `<div class="abs x dim" style="left:${n <= 3 ? 136 : 118}px;top:27px;font-size:14px;line-height:19px;white-space:nowrap">${faceTag(t.artist)}${esc(t.artist)}</div>`)
      fit(title, n <= 3 ? 242 : 260)
      fit(artist, n <= 3 ? 242 : 260)
      s.on(cover, 'click', () => select(i))
      s.on(row, 'click', () => select(i))
      return { t, i, cover, row, badge, title, artist }
    })
    const hero = i => {
      const t = DATA.tracks[i]
      heroInfo.textContent = ''
      const solo = n === 1
      const badge = el(heroInfo, `<div class="abs badge x" style="left:${solo ? 24 : 172}px;top:${solo ? 402 : 140}px;width:60px;height:40px;font-size:23px">#${i + 1}</div>`)
      pop(badge, 100)
      const at = solo ? { x: 24 } : { x: 172 }
      const title = text(heroInfo, solo ? 468 : 209, 30, t.title, at)
      letters(title, title.textContent, 180, 22)
      const artist = text(heroInfo, solo ? 500 : 244, 17, t.artist, { ...at, cls: 'x dim', lead: faceTag(t.artist) })
      rise(artist, 300, 14)
    }
    const layout = first => {
      const rest = order.slice(1)
      items.forEach(it => {
        const slot = rest.indexOf(it.i)
        const top = order[0] === it.i
        Object.assign(it.cover.style, top ? (n === 1 ? { left: '71px', top: '112px', width: '271px', height: '271px' } : { left: '21px', top: '123px', width: '138px', height: '138px' }) : { left: roomy ? '80px' : '83px', top: (rowTops[slot] - Math.floor(small / 2)) + 'px', width: small + 'px', height: small + 'px' })
        it.cover.style.borderRadius = top ? '18px' : roomy ? '12px' : '8px'
        it.row.style.top = top ? '176px' : (rowTops[slot] - 26) + 'px'
        it.row.style.opacity = top ? 0 : 1
        it.row.style.pointerEvents = top ? 'none' : 'auto'
        if (first && !top) rise(it.row, 250 + slot * 110, 40)
      })
      hero(order[0])
    }
    const select = i => {
      if (order[0] === i) return
      const before = new Map(items.map(it => [it.i, measure(it.cover)]))
      order = order.map(k => k === i ? order[0] : k)
      order[0] = i
      audio.feature(DATA.tracks[i].key)
      items.forEach(it => it.row.getAnimations().forEach(a => a.cancel()))
      layout(false)
      items.forEach(it => {
        const a = before.get(it.i), b = measure(it.cover)
        if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 1) return
        it.cover.style.zIndex = it.i === i ? 5 : 3
        anim(it.cover, [{ transformOrigin: '0 0', transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${a.w / b.w},${a.h / b.h})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 620, easing: EASE.soft, fill: 'none' })
      })
      buzz(10)
      audio.tick(8)
      api.dwell(6000)
    }
    layout(true)
    T(n > 1 ? 'tracks_top' : 'tracks_one', { n }).forEach((line, i) => rise(text(root, 566 + i * 34, 28, line), 800 + i * 80, 26))
  }
})

SCENES.push({
  id: 'summary', chapter: 5, bg: 'summary', auto: 0,
  when: () => !DATA.quiet,
  build(root, s, api) {
    const track = DATA.tracks[0]
    audio.feature(track?.key)
    const back = el(root, `<div class="final"></div>`)
    anim(back, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 })

    const hero = el(root, `<div class="final-hero">${img(track.cover, track.title)}</div>`)
    anim(hero, [{ opacity: 0 }, { opacity: 1 }], { duration: 700 })

    const line = (cls, x, y, width, content, delay) => {
      const node = el(root, `<div class="fl ${cls} x" style="left:${x}px;top:${y}px;width:${width}px">${esc(content)}</div>`)
      rise(node, delay, 14, 600)
      return node
    }
    fit(line('fl-title', 24, 284, 365, track.title, 200), 365, .6)
    const sub = line('fl-sub', 24, 331, 365, '', 280)
    sub.innerHTML = esc(T('sum_track', { artist: '\n' })).replace('\n', () => faceTag(track.artist) + esc(track.artist))

    const short = Math.max(DATA.artists.length, DATA.tracks.length) <= 3
    const list = (x, label, items, shape) => {
      fit(line('fl-label', x, 380, 172, label, 360), 172, .6)
      items.slice(0, 5).forEach((item, i) => {
        const node = el(root, short
          ? `<div class="fl fl-thumb x" style="left:${x}px;top:${408 + i * 44}px"><div class="${shape}">${img(item.image, item.name)}</div><span>${esc(item.name)}</span></div>`
          : `<div class="fl fl-item x" style="left:${x}px;top:${406 + i * 28}px"><i>${i + 1}</i>${tag(item.image, item.name, !!shape)}<span>${esc(item.name)}</span></div>`)
        rise(node, 440 + i * 80, 14, 600)
      })
    }
    list(24, T(DATA.artists.length > 1 ? 'sum_artists' : 'sum_artist'), DATA.artists.map(a => ({ name: a.name, image: a.img })), 'face')
    list(217, T(DATA.tracks.length > 1 ? 'sum_tracks' : 'sum_track_one'), DATA.tracks.map(t => ({ name: t.title, image: t.cover })), '')

    const total = el(root, `<div class="fl fl-total x" style="left:24px;top:558px;width:365px"><b>${spaced(DATA.minutes)}</b><span>${esc(P('minutes_since', DATA.minutes, { since: SINCE }))}</span></div>`)
    const number = total.firstChild
    rise(total, 860, 14, 600)
    let t = -860
    s.frame(dt => {
      if (t > 1600) return
      t += dt
      number.textContent = spaced(Math.round((1 - Math.pow(1 - clamp(t / 1500, 0, 1), 3)) * DATA.minutes))
    })

    const send = el(root, `<button class="act x hit sel" data-hit style="left:24px">${esc(T('send'))}</button>`)
    const again = el(root, `<button class="act x hit" data-hit style="left:212px">${esc(T('again'))}</button>`)
    rise(send, 960, 18)
    rise(again, 1040, 18)
    s.on(send, 'click', () => api.share())
    s.on(again, 'click', () => api.restart())
  }
})

SCENES.push({
  id: 'since', chapter: 0, bg: 'since', auto: 6500,
  when: () => DATA.partial,
  build(root, s, api) {
    const from = DATA.from.getMonth(), until = DATA.until.getMonth()
    const asked = text(root, 146, 72, T('since_q'))
    letters(asked, asked.textContent, 150, 70)
    rise(text(root, 208, 32, T('since_almost'), { cls: 'faint' }), 900, 20)
    MONTHS.forEach((name, i) => {
      const x = 24 + (i % 3) * 124, y = 250 + Math.floor(i / 3) * 60
      const live = i >= from && i <= until
      const chip = el(root, `<div class="month x" style="left:${x}px;top:${y}px">${name}</div>`)
      anim(chip, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], { delay: 1100 + i * 40, duration: 500, easing: EASE.back })
      if (live) {
        s.after(2400 + (i - from) * 240, () => {
          chip.classList.add('live')
          anim(chip, [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 420, fill: 'none' })
          audio.tick((i - from) * 3)
        })
      } else {
        s.after(1900 + i * 55, () => {
          anim(chip, [{ opacity: 1 }, { opacity: .25 }], { duration: 650 })
        })
      }
    })
    const lines = DATA.late ? T('since_late', { date: dayMonth(DATA.from) }) : P('since_count', MONTH_SPAN, { since: SINCE })
    rise(text(root, 524, 25, lines[0]), 2500, 22)
    rise(text(root, 558, 25, lines[1]), 2650, 22)
    if (!DATA.late && !DATA.quiet) rise(text(root, 612, 30, T('since_what'), { cls: 'x pale' }), 3600, 16)
  }
})

SCENES.push({
  id: 'quiet', chapter: 6, bg: 'detail', auto: 0,
  when: () => DATA.quiet,
  build(root, s, api) {
    const page = sheet(root)
    type(page, 'big', T('quiet_title'))
    note(page, T('quiet_text').join(' '), 'dim gap')
    if (DATA.minutes) label(page, `${spaced(DATA.minutes)} ${P('minutes_since', DATA.minutes, { since: SINCE })}`, 'foot')
    note(page, T('quiet_more'), DATA.minutes ? 'dim gap-s' : 'dim foot')
    const cta = el(page, `<button class="cta x hit gap-l" data-hit>${esc(T(ENV.close ? 'quiet_listen' : 'quiet_restart'))}</button>`)
    s.on(cta, 'click', () => ENV.close ? ENV.close() : api.restart())
  }
})

const ANSWERS = {}

const shuffled = (list, seed) => list.map((v, i) => [v, Math.sin(seed + i * 91.7) % 1]).sort((a, b) => a[1] - b[1]).map(p => p[0])
const oneOf = list => list[DATA.minutes % list.length]

const tally = (s, node, to, ms, show = v => spaced(v)) => {
  let t = 0
  node.textContent = show(0)
  const tick = s.frame(dt => {
    t += dt
    const p = clamp(t / ms, 0, 1)
    node.textContent = show(Math.round(to * (1 - Math.pow(1 - p, 3))))
    if (p === 1) s.stop(tick)
  })
}

const FANS = [
  [[0, -84, 0, 5]],
  [[-52, -76, -7, 4], [52, -76, 7, 5]],
  [[-78, -64, -10, 3], [0, -86, 0, 5], [78, -64, 10, 2]],
  [[-90, -56, -12, 2], [-34, -82, -4, 4], [34, -82, 4, 5], [90, -56, 12, 1]],
  [[-92, -54, -12, 2], [-50, -76, -6, 3], [0, -88, 0, 5], [50, -76, 6, 4], [92, -54, 12, 1]]
]

const mixPalette = data => {
  const plain = { dim: '#14161c' }, buckets = Array.from({ length: 12 }, () => ({ count: 0, s: 0, h: 0 }))
  let total = 0, colored = 0, dark = 0
  const shade = [0, 0, 0]
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    total++
    const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255]
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min
    if (l < .25) {
      dark++
      shade[0] += data[i]
      shade[1] += data[i + 1]
      shade[2] += data[i + 2]
    }
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0
    if (s < .16 || l < .12 || l > .88) continue
    colored++
    const h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4)
    const bucket = buckets[Math.min(11, Math.floor(h / 30))]
    bucket.count++
    bucket.s += s
    bucket.h += h
  }
  if (!total) return plain
  if (colored / total < .05) return { dim: dark ? `rgb(${shade.map(v => Math.min(Math.round(v / dark), 30)).join(',')})` : '#121418' }
  const best = skip => buckets.reduce((found, bucket, i) => {
    if (i === skip || !bucket.count || skip >= 0 && bucket.count < buckets[skip].count * .2) return found
    if (skip >= 0 && Math.min(Math.abs(i - skip), 12 - Math.abs(i - skip)) < 2) return found
    const score = bucket.count * (.3 + bucket.s / bucket.count * .7)
    return score > found.score ? { i, score } : found
  }, { i: -1, score: -1 }).i
  const first = best(-1), second = best(first), tone = buckets[second < 0 ? first : second]
  return { dim: `hsl(${tone.h / tone.count},${Math.max(tone.s / tone.count * (second < 0 ? .9 : .85), .35) * 100}%,24%)` }
}

const paintMix = (c, image, word, number) => {
  const SIZE = 152, CELL = 5, COUNT = Math.floor(SIZE / CELL), ORIGIN = (SIZE - COUNT * CELL) / 2 + CELL / 2
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
  const finish = dim => {
    const tint = c.createLinearGradient(0, SIZE, SIZE, 0)
    tint.addColorStop(0, dim)
    tint.addColorStop(1, 'rgba(0,0,0,.2)')
    c.fillStyle = tint
    c.fillRect(0, 0, SIZE, SIZE)
    c.save()
    c.translate(10, 10)
    c.scale(1, 15 / 16)
    c.translate(-24, -644)
    c.fillStyle = '#fff'
    c.fill(new Path2D(LOGO))
    c.restore()
    c.fillStyle = '#fff'
    c.font = '30.4px LV'
    c.letterSpacing = '-1.52px'
    c.fillText(number, 9, 136.7)
    c.font = '15.2px LV'
    c.fillText(word, 9, 106.4)
  }
  const sample = (image, size, crop) => {
    const small = document.createElement('canvas')
    small.width = small.height = size
    const g = small.getContext('2d', { willReadFrequently: true })
    const cut = crop ? Math.min(image.width, image.height) : 0
    if (crop) g.drawImage(image, (image.width - cut) / 2, (image.height - cut) / 2, cut, cut, 0, 0, size, size)
    else g.drawImage(image, 0, 0, size, size)
    return g.getImageData(0, 0, size, size).data
  }
  c.fillStyle = '#0b0b0b'
  c.fillRect(0, 0, SIZE, SIZE)
  if (!image) return finish('#14161c')
  const data = sample(image, SIZE, true), { dim } = mixPalette(sample(image, 48, false))
  for (let row = 0; row < COUNT; row++) for (let column = 0; column < COUNT; column++) {
    const x = ORIGIN + column * CELL, y = ORIGIN + row * CELL
    const at = (Math.floor(y) * SIZE + Math.floor(x)) * 4
    const light = (.299 * data[at] + .587 * data[at + 1] + .114 * data[at + 2]) / 255
    const threshold = (BAYER[row & 3][column & 3] + .5) / 16
    if (light < .08 && light <= threshold * .25) continue
    c.fillStyle = `rgb(${data[at]},${data[at + 1]},${data[at + 2]})`
    c.beginPath()
    c.arc(x, y, (.85 + light * 1.4) * (light > threshold * .65 ? 1 : .72), 0, 7)
    c.fill()
  }
  finish(dim)
}

const mixCover = (parent, side, song, word, number) => {
  const node = el(parent, `<div class="mix wait" style="width:${side}px;height:${side}px;border-radius:${12 * side / 152}px"><canvas width="${side * 2}" height="${side * 2}"></canvas></div>`)
  const c = node.firstChild.getContext('2d')
  c.scale(side * 2 / 152, side * 2 / 152)
  paintMix(c, null, word, number)
  picture(song.cover, song.title).then(image => {
    paintMix(c, image, word, number)
    anim(node.firstChild, [{ opacity: .5 }, { opacity: 1 }], { duration: 350 })
  }).catch(() => {}).finally(() => node.classList.remove('wait'))
  return node
}

const ROSE = { ink: '255,176,158', base: '#260806' }

const raster = (s, wall, W, H, spots, { peek = () => false, ink = '196,232,168', base = '#151c14' } = {}) => {
  const STEP = 9.5, LEVELS = 10
  const canvas = el(wall, `<canvas width="${W * 2}" height="${H * 2}"></canvas>`)
  const g = canvas.getContext('2d')
  g.scale(2, 2)
  const dots = []
  for (let line = 0, y = STEP / 2; y < H + STEP / 2; line++, y += STEP * .866) {
    for (let x = line % 2 ? 0 : STEP / 2; x < W + STEP; x += STEP) dots.push({ x, y, light: .2, open: 0, goal: 0, wait: 0 })
  }
  spots.forEach(spot => picture(spot.src, spot.name).then(image => {
    const small = document.createElement('canvas')
    small.width = Math.ceil(spot.w / 4)
    small.height = Math.ceil(spot.h / 4)
    const c = small.getContext('2d', { willReadFrequently: true })
    const k = Math.max(small.width / image.width, small.height / image.height)
    c.drawImage(image, (small.width - image.width * k) / 2, (small.height - image.height * k) / 2, image.width * k, image.height * k)
    const data = c.getImageData(0, 0, small.width, small.height).data
    const mine = dots.filter(d => d.x >= spot.x && d.x <= spot.x + spot.w && d.y >= spot.y && d.y <= spot.y + spot.h)
    const seen = mine.map(d => {
      const at = (Math.min(small.height - 1, Math.floor((d.y - spot.y) / 4)) * small.width + Math.min(small.width - 1, Math.floor((d.x - spot.x) / 4))) * 4
      return (data[at] * .3 + data[at + 1] * .59 + data[at + 2] * .11) / 255
    })
    const low = Math.min(...seen), high = Math.max(...seen, low + .2)
    mine.forEach((d, i) => { d.light = Math.pow((seen[i] - low) / (high - low), 1.25) })
  }).catch(() => {}))

  let age = 0, odd = false
  const circles = (color, list) => {
    g.fillStyle = color
    g.beginPath()
    for (const [d, r] of list) {
      g.moveTo(d.x + r, d.y)
      g.arc(d.x, d.y, r, 0, 7)
    }
    g.fill()
  }
  const paint = () => {
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = base
    g.fillRect(0, 0, W, H)
    const levels = Array.from({ length: LEVELS + 1 }, () => []), holes = []
    for (const d of dots) {
      const wave = 1 + .16 * Math.sin(age / 700 + d.x * .018 + d.y * .026)
      const r = .34 * STEP * (1 - d.open)
      if (r > .3) levels[clamp(Math.round((d.light * .95 * wave + .06) * LEVELS), 1, LEVELS)].push([d, r])
      if (d.open > .02) holes.push([d, d.open * STEP * .64])
    }
    levels.forEach((list, i) => circles(`rgba(${ink},${i / LEVELS})`, list))
    g.globalCompositeOperation = 'destination-out'
    circles('#000', holes)
  }
  s.frame(dt => {
    age += dt
    let busy = false
    for (const d of dots) {
      if (d.wait > 0) {
        d.wait -= dt
        if (d.wait <= 0) d.goal = 1
      }
      const goal = Math.max(d.goal, peek(d, age) ? 1 : 0)
      const step = (goal - d.open) * (1 - Math.exp(-dt / (goal > d.open ? 70 : 220)))
      d.open += step
      if (Math.abs(step) > .002) busy = true
    }
    if (dots.every(d => d.open > .985)) {
      canvas.style.visibility = 'hidden'
      return
    }
    if (busy || (odd = !odd)) paint()
  })
  paint()
  return {
    dots,
    open: (x, y) => dots.forEach(d => { if (!d.goal) d.wait = 1 + Math.hypot(d.x - x, d.y - y) * 1.3 }),
    show: () => { dots.forEach(d => { d.goal = d.open = 1 }); canvas.style.visibility = 'hidden' }
  }
}

const reel = (node, places, family) => {
  pen.font = `100px ${family}`
  pen.letterSpacing = '0px'
  const widths = Array.from('0123456789', digit => pen.measureText(digit).width / 100 - .05), cell = Math.max(...widths)
  const gap = .17
  node.classList.add('reel')
  const slots = Array.from({ length: places }, (_, i) => {
    const place = places - 1 - i
    const slot = el(node, '<span class="slot" aria-hidden="true"></span>')
    return { slot, place, digit: null, at: 0, gap: place === 3 ? el(node, '<span class="gap-slot" aria-hidden="true"></span>') : null }
  })
  const flip = (cellState, digit, direction, still) => {
    if (cellState.digit === digit) return
    const now = performance.now(), quick = now - cellState.at < 70
    cellState.at = now
    cellState.digit = digit
    const { slot } = cellState
    const leaving = slot.lastChild
    while (slot.childNodes.length > 1) slot.firstChild.remove()
    if (still || quick || !leaving) {
      slot.textContent = ''
      el(slot, `<b>${digit}</b>`)
      return
    }
    const next = el(slot, `<b>${digit}</b>`)
    anim(leaving, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-.28 * direction}em)` }], { duration: 90, easing: 'ease-in' }).onfinish = () => leaving.remove()
    anim(next, [{ opacity: 0, transform: `translateY(${.28 * direction}em)` }, { opacity: 1, transform: 'none' }], { delay: 30, duration: 150 })
  }
  let last = null
  return (value, settled = false) => {
    const digits = String(value), wide = value >= 10000
    const direction = last !== null && value < last ? -1 : 1, still = last === null
    last = value
    node.setAttribute('aria-label', spaced(value))
    slots.forEach(cellState => {
      const { slot, place, gap: space } = cellState
      const shown = place < digits.length
      const narrow = place === digits.length - 1 && digits[0] === '1' && digits.length > 1 ? .2 : 0
      slot.style.width = shown ? `${settled ? widths[digits[digits.length - 1 - place]] : cell - narrow}em` : '0em'
      slot.style.opacity = shown ? 1 : 0
      if (shown) flip(cellState, digits[digits.length - 1 - place], direction, still)
      if (space) space.style.width = wide ? `${gap}em` : '0em'
    })
    if (settled) return [...digits].reduce((sum, digit) => sum + widths[digit], wide ? gap : 0)
    return digits.length * cell - (digits[0] === '1' && digits.length > 1 ? .2 : 0) + (wide ? gap : 0)
  }
}

const counter = (parent, size = 124) => {
  const box = el(parent, `<div class="counter under foot x" role="text" style="font-size:${size}px;height:${Math.round(size * .742)}px"><span></span></div>`)
  const set = reel(box.firstChild, 6, 'LX')
  return (value, settled) => { box.firstChild.style.transform = `translateX(-50%) scale(${Math.min(1, 365 / (set(value, settled) * size))})` }
}

const climb = (s, count, from, to, delay) => {
  count(from)
  s.after(delay, () => {
    let t = 0, shown = 0
    const run = s.frame(dt => {
      t += dt
      shown += dt
      const p = clamp(t / 700, 0, 1)
      if (p < 1 && shown < 60) return
      shown = 0
      count(Math.round(from + (to - from) * (1 - (1 - p) ** 3)), p === 1)
      if (p === 1) s.stop(run)
    })
  })
}

const switcher = (node, spread = 0) => {
  node.classList.add('switcher')
  let shown = null, old = null
  return (content, direction = 1) => {
    if (content === shown) return
    const first = shown === null
    shown = content
    const next = el(node, '<span class="state"></span>')
    const chars = spread ? split(next, content) : [next]
    if (!spread) next.textContent = content
    node.style.width = `${next.offsetWidth}px`
    old?.remove()
    old = node.querySelector('.state.current')
    next.classList.add('current')
    if (first) return
    const from = 8 * direction
    chars.forEach((c, i) => anim(c, [{ opacity: 0, transform: `translateY(${from}px)` }, { opacity: 1, transform: 'none' }], { delay: 50 + i * spread, duration: 170 }))
    if (!old) return
    const gone = old
    gone.classList.remove('current')
    const leaving = spread ? [...gone.children] : [gone]
    leaving.forEach((c, i) => {
      const a = anim(c, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-from}px)` }], { duration: 80, easing: 'ease-in' })
      if (i === leaving.length - 1) a.onfinish = () => gone.remove()
    })
  }
}

const FEELS = [100, 600, 1500, 5000, 30000, 60000, Infinity]
const LADDER = v => 10 * Math.pow(20000, v)

SCENES.push({
  id: 'minutes', chapter: 0, bg: 'minutes', auto: 0,
  when: () => !DATA.quiet,
  build(root, s, api) {
    const box = el(root, '<div class="scene box"></div>')
    const real = DATA.minutes
    const perDay = real / DATA.days
    const judge = guess => {
      if (guess === null) return T(perDay < 30 ? 'judge_light' : perDay < 120 ? 'judge_mid' : perDay <= 600 ? 'judge_high' : 'judge_max')
      const ratio = guess / Math.max(1, real), off = Math.max(ratio, 1 / ratio)
      if (off <= 1.15) return oneOf(T('guess_exact'))
      if (off <= 1.5) return oneOf(T('guess_near'))
      const side = ratio < 1 ? 'guess_low' : 'guess_high'
      return off >= 2 ? P(side, Math.round(off)) : T(`${side}_bit`)
    }
    let done = false, value = LADDER(.5)
    const reveal = (guess, instant) => {
      done = true
      ANSWERS.minutes = guess
      box.textContent = ''
      const page = sheet(box)
      headline(page, judge(guess))
      const count = counter(page)
      count(instant || guess === null ? real : guess, instant || guess === null)
      if (!instant && guess !== null) climb(s, count, guess, real, 450)
      label(page, P('minutes_since', real, { since: SINCE }), 'under gap-m')
      const spent = Math.round(real / 60)
      if (real >= 60) label(page, capital(P('guess_hours', spent).replace(/^[\s,]+/, '')), 'pale under')
      api.dwell(6500)
    }
    if ('minutes' in ANSWERS) reveal(ANSWERS.minutes, true)
    else {
      const page = sheet(box)
      headline(page, T('guess_ask'))
      const count = counter(page)
      const line = el(page, '<div class="t t-note dim under gap-s spent"><span></span><span></span><span></span></div>')
      const [before, middle, after] = line.children
      const showBefore = switcher(before), showHours = reel(middle, 4, 'LV'), showAfter = switcher(after)
      const showFeel = switcher(el(page, '<div class="t t-body x pale under gap"></div>'), 4)
      const wrap = el(page, `<div class="range hit" data-hit data-drag><input class="slide" type="range" min="0" max="1000" value="0" aria-label="${esc(T('guess_aria'))}"><span class="groove" aria-hidden="true"><i></i></span></div>`)
      const input = wrap.firstChild, full = wrap.querySelector('i')
      let tier = -1
      const draw = () => {
        const share = input.value / 1000, raw = LADDER(share)
        value = Math.round(raw / (raw < 1000 ? 10 : 100)) * (raw < 1000 ? 10 : 100)
        count(value)
        const spent = Math.round(value / 60)
        const [lead, tail = ''] = (P('guess_unit', value) + (value < 60 ? '' : P('guess_hours', spent))).split(/\d+/)
        middle.style.display = value < 60 ? 'none' : ''
        showBefore(lead)
        if (value >= 60) showHours(spent)
        showAfter(tail)
        input.setAttribute('aria-valuetext', `${spaced(value)} ${lead}`)
        full.style.width = `${28 + share * 337}px`
        const next = FEELS.findIndex(limit => value < limit)
        if (next === tier) return
        const up = next > tier
        tier = next
        showFeel(T('guess_feel')[tier], up ? 1 : -1)
      }
      let touched = false, age = -500
      const set = share => { input.value = Math.round(clamp(share, 0, 1) * 1000); draw() }
      draw()
      const sweep = s.frame(dt => {
        age += dt
        if (touched || age > 1300) return s.stop(sweep)
        if (age > 0) set(.5 * (1 - (1 - Math.min(1, age / 1200)) ** 3))
      })
      const drag = e => {
        const area = wrap.getBoundingClientRect()
        set(((e.clientX - area.left) / area.width * 365 - 14) / 337)
        buzz(3)
      }
      s.on(wrap, 'pointerdown', e => {
        touched = true
        wrap.setPointerCapture(e.pointerId)
        drag(e)
      })
      s.on(wrap, 'pointermove', e => { if (e.buttons) drag(e) })
      s.on(input, 'input', () => { touched = true; draw(); buzz(3) })
      const go = el(page, `<button class="choice sel x hit" data-hit>${esc(T('guess_go'))}</button>`)
      rise(go, 500, 18)
      s.on(go, 'click', () => { touched = true; reveal(value) })
      api.wait()
    }
    return { next: () => done ? false : (reveal(null), true) }
  }
})

const comparison = (() => {
  let chosen
  return () => {
    if (chosen) return chosen
    let last = null
    try { last = localStorage.getItem('wrapped-compare') } catch {}
    chosen = COMPARE.pick(DATA.minutes, ENV.query.get('compare'), last)
    try { localStorage.setItem('wrapped-compare', chosen.id) } catch {}
    return chosen
  }
})()

SCENES.push({
  id: 'journey', chapter: 0, bg: 'minutes', auto: 9000,
  when: () => !DATA.quiet,
  build(root, s) {
    const m = DATA.minutes, item = comparison(), count = COMPARE.count(item, m), moon = item.id === 'moon'
    background.set(item.bg)
    const page = sheet(root)
    headline(page, COMPARE.title(item, m), 'long')
    climb(s, counter(page, 236), 0, count, 500)
    type(page, 'unit', COMPARE.word(count, item.word), { cls: 'under gap-m' }).style.marginLeft = 0
    if (moon) label(page, T('km', { n: spaced(count * 768800) }), 'under')
    note(page, COMPARE.note(item), 'dim under gap-s')
  }
})

const fact = (id, chapter, build) => SCENES.push({ id, chapter, bg: id === 'hour' ? 'day' : id === 'romance' ? 'cover' : id === 'skips' ? 'podium' : id === 'loyal' ? 'repeat' : 'detail', auto: 8000, when: () => !DATA.quiet, build })

fact('romance', 2, (root, s, api) => {
  const r = DATA.stats.romance, song = DATA.moods.romance
  const start = new Date(`${r.from}T12:00:00`)
  const near = Math.round(r.plays * .7), far = Math.round(r.plays * .25)
  const asking = PLAN.ask === 'romance' && !('romance' in ANSWERS)
  const W = 365, H = 214
  const page = sheet(root)
  const [first, second, question] = P('romance_ask', r.days)
  let title = headline(page, asking ? [first, second] : T('romance_head'), 'steady')
  const cover = el(page, `<div class="cover gap">${img(song.cover, song.title)}</div>`)
  const veil = raster(s, cover, W, H, [{ x: 0, y: 0, w: W, h: H, src: song.cover, name: song.title }], ROSE)
  let done = false

  const answer = (value, instant, from = [W / 2, H / 2]) => {
    if (done) return
    done = true
    if (asking) ANSWERS.romance = value
    audio.feature(song.key)
    page.querySelectorAll('.ask').forEach(node => node.remove())
    if (value != null) {
      const verdict = T(value === r.plays ? 'romance_exact' : value === near ? 'romance_near' : 'romance_far')
      const next = headline(page, verdict, 'steady')
      title.replaceWith(next)
      title = next
      rise(title, 0, 14, 450)
    }
    if (instant) veil.show()
    else veil.open(...from)
    const big = type(page, 'big', P('times', r.plays), { cls: 'under foot' })
    big.style.marginLeft = 0
    const show = n => { big.textContent = P('times', n) }
    if (instant) show(r.plays)
    else climb(s, show, 0, r.plays, 250)
    const rows = [big, label(page, song.title, 'under', songTag(song)), note(page, `${P('romance_span', r.days, { date: dayMonth(start) })}. ${T('romance_silence')}`, 'dim under gap-s')]
    if (asking) rows.forEach((node, i) => rise(node, 120 + i * 70, 14, 450))
    api.dwell(7000)
  }

  if (!asking) {
    const again = 'romance' in ANSWERS
    if (again) answer(ANSWERS.romance, true)
    else s.after(700, () => answer(null))
    return { next: () => false }
  }
  label(page, question, 'foot ask')
  shuffled([far, near, r.plays], DATA.minutes).forEach((value, i) => {
    const chip = el(page, `<button class="choice x hit ask ${i ? '' : 'gap-m'}" data-hit>${esc(P('times', value))}</button>`)
    s.on(chip, 'click', () => { buzz(12); answer(value, false, [W / 2, H + 40 + i * 60]) })
  })
  api.wait()
  return { next: () => done ? false : (answer(null), true) }
})

const figure = (root, s, head, value, unit, aside) => {
  const page = sheet(root)
  headline(page, head, 'long')
  climb(s, counter(page, 236), 0, value, 500)
  type(page, 'unit', unit, { cls: 'under gap-m' }).style.marginLeft = 0
  note(page, aside, 'dim under gap-s')
}

fact('skips', 2, (root, s) => {
  const k = DATA.stats.skips
  figure(root, s, T('skips_head'), k.seconds, P('seconds', k.seconds), P('skips_note', k.count))
})

const portrait = (root, s, value, name, tint, total, show, tail) => {
  const side = 365
  const page = sheet(root)
  const cover = el(page, `<div class="cover square">${img(value, name)}</div>`)
  const veil = raster(s, cover, side, side, [{ x: 0, y: 0, w: side, h: side, src: value, name }], tint)
  s.after(900, () => veil.open(side / 2, side / 2))
  const big = type(page, 'big', show(total), { cls: 'under foot' })
  big.style.marginLeft = 0
  climb(s, v => { big.textContent = show(v) }, 0, total, 900)
  tail(page)
}

fact('loyal', 2, (root, s) => {
  audio.feature(DATA.moods.loyal?.key)
  const l = DATA.stats.loyal, song = DATA.moods.loyal
  portrait(root, s, song.cover, song.title, ROSE, l.plays, v => T('loyal_of', { n: v }), page => {
    note(page, T('loyal_skips'), 'under')
    label(page, song.title, 'under gap-s', songTag(song))
    note(page, T('loyal_never'), 'dim under')
  })
})

fact('perday', 3, (root, s) => {
  const daily = Math.round(DATA.minutes / DATA.days)
  figure(root, s, T('perday_head'), daily, P('perday_unit', daily), DATA.partial ? T('perday_since', { since: SINCE }) : T('perday_year'))
})

fact('devotion', 2, (root, s) => {
  audio.feature(DATA.artists[0]?.key)
  const a = DATA.artists[0], share = Math.min(100, Math.round(a.minutes / DATA.minutes * 100))
  portrait(root, s, a.img, a.name, {}, share, v => `${v}%`, page => {
    note(page, `${T('devotion_all')} ${T('devotion_took')}`, 'under')
    label(page, a.name, 'pale under gap-s', tag(a.img, a.name, true))
  })
})

const skyline = (s, parent, hours) => {
  const W = 365, H = 206, TALL = 176, PITCH = W / 24, WIDE = 10
  const canvas = el(parent, `<canvas class="skyline gap" width="${W * 2}" height="${H * 2}"></canvas>`)
  const c = canvas.getContext('2d')
  c.scale(2, 2)
  const most = Math.max(...hours) || 1, peak = hours.indexOf(most)
  const real = hours.map(v => Math.max(WIDE, v / most * TALL))
  let age = 0, since = -1, guess = null
  const idle = hour => 34 + 26 * Math.sin(hour * .9 + age / 520) + 22 * Math.sin(hour * .37 - age / 760)
  const paint = () => {
    c.clearRect(0, 0, W, H)
    for (let hour = 0; hour < 24; hour++) {
      const t = since < 0 ? 0 : clamp((since - hour * 16) / 420, 0, 1), grown = 1 - Math.pow(1 - t, 3)
      const height = lerp(Math.max(WIDE, idle(hour)), real[hour], grown)
      const mine = guess === null || KIT.partAt(hour) === guess
      c.fillStyle = hour === peak && t > 0 ? `rgba(196,232,168,${.24 + .76 * grown})` : `rgba(255,255,255,${.24 + (mine ? .66 : .26) * grown})`
      c.beginPath()
      c.roundRect(hour * PITCH + (PITCH - WIDE) / 2, TALL - height, WIDE, height, WIDE / 2)
      c.fill()
    }
    c.font = '13px LV'
    c.fillStyle = 'rgba(255,255,255,.72)'
    for (const hour of [0, 6, 12, 18, 23]) {
      c.textAlign = hour === 0 ? 'left' : hour === 23 ? 'right' : 'center'
      c.fillText(HOUR12 ? (hour % 12 ? hour % 12 : meridiem(hour)) : String(hour).padStart(2, '0'), hour === 0 ? 2 : hour === 23 ? W - 2 : (hour + .5) * PITCH, TALL + 24)
    }
  }
  const run = s.frame(dt => {
    age += dt
    if (since >= 0) since += dt
    paint()
    if (since > 1000) s.stop(run)
  })
  paint()
  return {
    peak,
    light: (value, instant) => {
      guess = value
      since = instant ? 5000 : 0
      paint()
    }
  }
}

fact('hour', 3, (root, s, api) => {
  const hours = DATA.stats.hours
  const asking = PLAN.ask === 'hour' && !('hour' in ANSWERS)
  const page = sheet(root)
  let title = headline(page, T(asking ? 'hour_ask' : 'hour_head'), 'steady')
  const chart = skyline(s, page, hours), peak = chart.peak, part = KIT.partAt(peak)
  let done = false

  const answer = (value, instant) => {
    if (done) return
    done = true
    if (asking) ANSWERS.hour = value
    background.set(`hour${KIT.phaseOf(peak)}`)
    page.querySelectorAll('.ask').forEach(node => node.remove())
    const guessed = value != null
    const verdict = guessed ? T(value === part ? 'hour_exact' : Math.min(Math.abs(value - part), 4 - Math.abs(value - part)) === 1 ? 'hour_near' : part === 0 ? 'hour_night' : 'hour_miss') : T('hour_head')
    const next = headline(page, verdict, 'steady')
    title.replaceWith(next)
    title = next
    chart.light(value ?? null, instant)
    const big = type(page, 'big', HOUR12 ? meridiem(peak) : `${peak}:00`, { cls: 'under foot' })
    big.style.marginLeft = 0
    const rows = [big, label(page, KIT.partOf(peak), 'under')]
    if (guessed) rows.push(note(page, T('hour_head').join(' '), 'dim under gap-s'))
    if (!instant) {
      rise(title, 0, 14, 450)
      rows.forEach((node, i) => rise(node, 600 + i * 90, 14, 450))
      s.after(700, () => buzz(20))
    }
    api.dwell(7000)
  }

  if (!asking) {
    if ('hour' in ANSWERS) answer(ANSWERS.hour, true)
    else s.after(500, () => answer(null))
    return { next: () => false }
  }
  T('part_labels').forEach((name, value) => {
    const chip = el(page, `<button class="choice x hit ask ${value ? '' : 'foot'}" data-hit>${esc(name)}</button>`)
    s.on(chip, 'click', () => { buzz(12); answer(value) })
  })
  api.wait()
  return { next: () => done ? false : (answer(null), true) }
})

fact('found', 4, (root, s) => {
  const song = DATA.moods.found, plays = DATA.stats.waveFound.plays
  audio.feature(song.key)
  const W = 365, H = 290
  const page = sheet(root)
  headline(page, T('found_head'))
  const cover = el(page, `<div class="cover tall gap">${img(song.cover, song.title)}</div>`)
  const veil = raster(s, cover, W, H, [{ x: 0, y: 0, w: W, h: H, src: song.cover, name: song.title }])
  s.after(900, () => veil.open(W / 2, H / 2))
  const big = type(page, 'big', `+${plays}`, { cls: 'under foot' })
  big.style.marginLeft = 0
  climb(s, v => { big.textContent = `+${v}` }, 0, plays, 900)
  note(page, P('found_after', plays), 'under')
  label(page, song.title, 'pale under gap-s', songTag(song))
  note(page, song.artist, 'dim under', faceTag(song.artist))
})

const chart = (page, list, delay) => list.forEach(([name, share, label], i) => {
  const node = row(page, name, share, label, !i)
  if (!i) node.classList.add('foot')
  rise(node, delay + i * 140, 18)
  const fill = node.querySelector('i')
  anim(fill, [{ width: '40px' }, { width: fill.style.width }], { delay: 500 + i * 120, duration: 800 })
})

fact('wavegenre', 4, root => {
  const g = DATA.stats.waveGenre
  const page = sheet(root)
  headline(page, T('wave_asked'))
  type(page, 'big', g.name, { cls: 'gap' })
  chart(page, [[g.name, g.times], ...g.others || []].map(([n, v]) => [n, v / g.times, P('times', v)]), 700)
})

fact('shift', 4, root => {
  const h = DATA.stats.shift
  const page = sheet(root)
  headline(page, T('shift_head'))
  const W = 365, H = 316, TOP = 80, LOW = 238, INSET = 9
  const values = [h.from.was, h.from.now, h.to.was, h.to.now], high = Math.max(...values), low = Math.min(...values)
  const y = v => LOW - (v - low) / (high - low || 1) * (LOW - TOP)
  const percent = v => `${Math.round(v * 100)}%`
  const curve = (a, b) => `M${INSET} ${y(a)}C${W * .5} ${y(a)} ${W * .5} ${y(b)} ${W - INSET} ${y(b)}`
  const drawing = el(page, `<svg class="cross gap" viewBox="0 0 ${W} ${H}" aria-hidden="true">
<path class="fell" pathLength="1" d="${curve(h.from.was, h.from.now)}"/>
<path class="rose" pathLength="1" d="${curve(h.to.was, h.to.now)}"/>
<g class="start"><circle class="fell" cx="${INSET}" cy="${y(h.from.was)}" r="9"/><circle class="rose" cx="${INSET}" cy="${y(h.to.was)}" r="9"/>
<text class="x" x="0" y="${y(h.from.was) - 22}">${percent(h.from.was)}</text><text class="name" x="0" y="${y(h.from.was) - 54}">${esc(h.from.name)}</text>
<text class="x pale" x="0" y="${y(h.to.was) + 40}">${percent(h.to.was)}</text>
<text class="when" x="0" y="${H - 4}">${esc(T('shift_before'))}</text></g>
<g class="end"><circle class="fell" cx="${W - INSET}" cy="${y(h.from.now)}" r="9"/><circle class="rose" cx="${W - INSET}" cy="${y(h.to.now)}" r="9"/>
<text class="x pale" x="${W}" y="${y(h.to.now) - 22}">${percent(h.to.now)}</text>
<text class="x" x="${W}" y="${y(h.from.now) + 40}">${percent(h.from.now)}</text>
<text class="when" x="${W}" y="${H - 4}">${esc(T('shift_after'))}</text></g></svg>`)
  const name = drawing.querySelector('.name')
  fit(name, 200, .7)
  drawing.querySelectorAll('path').forEach((path, i) => anim(path, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { delay: 700 + i * 120, duration: 900, easing: EASE.inOut }))
  anim(drawing.querySelector('.end'), [{ opacity: 0 }, { opacity: 1 }], { delay: 1500, duration: 300 })
  type(page, 'big', h.to.name, { cls: 'pale under foot' }).style.marginLeft = 0
  note(page, P('shift_weeks', h.weeks), 'dim under gap-s')
})

fact('genres', 4, root => {
  const page = sheet(root)
  headline(page, T('genres_head'))
  const list = DATA.stats.genres.slice(0, 3)
  chart(page, list.map(g => [g.name, g.share / list[0].share, `${Math.round(g.share * 100)}%`]), 600)
})

SCENES.push({
  id: 'rank', chapter: 0, bg: 'gold', auto: 7000,
  when: () => !DATA.quiet && !!DATA.joined,
  build(root) {
    const tier = RANK.of(DATA.joined, LAUNCH)
    background.set(tier.bg)
    const page = sheet(root)
    headline(page, tier.lines)
    if (tier.key === 'og') {
      type(page, 'hero', 'OG', { cls: 'gold foot' })
      type(page, 'title', tier.title, { cls: 'gold under gap-m' }).style.marginLeft = 0
    } else type(page, 'hero', tier.title, { cls: 'foot' })
    note(page, tier.since, 'dim under gap-s')
  }
})

const WANTED = 5
const SLOT_ORDER = ['habit', 'time', 'taste']
const SHOWS = {
  romance: ['romance'], skips: ['skips'], loyal: ['loyal'], repeat: ['repeat'], devotion: ['devotion'],
  hour: ['hour'], day: ['daytitle', 'date'], perday: ['perday'],
  found: ['found'], wavegenre: ['wavegenre'], shift: ['shift'], genres: ['genres']
}

function candidates(data) {
  const st = data.stats, list = []
  const add = (id, slot, strong, weak, score) => { if (strong || weak) list.push({ id, slot, tier: strong ? 2 : 1, score }) }
  const r = st.romance, sk = st.skips, lo = st.loyal, wf = st.waveFound, wg = st.waveGenre, sh = st.shift
  const ended = r && new Date(`${r.from}T12:00:00`).getTime() + (r.days + r.silent) * 864e5 <= data.until.getTime()
  const story = r && r.plays >= 10 && r.days >= 1 && r.days <= 14 && r.silent >= 14 && ended
  add('romance', 'habit', story && r.plays >= 20, story, r?.plays / 20)
  add('skips', 'habit', sk && sk.count >= 30 && sk.seconds >= 1, sk && sk.count >= 10 && sk.seconds >= 1, sk?.count / 90)
  add('loyal', 'habit', lo && lo.plays >= 10 && !lo.skips, lo && lo.plays >= 5 && !lo.skips, lo?.plays / 10)
  add('repeat', 'habit', !!data.repeat, false, .1)
  const hours = st.hours?.length === 24 ? st.hours : []
  const total = hours.reduce((a, b) => a + b, 0), peak = Math.max(0, ...hours)
  add('hour', 'time', total >= 180 && peak >= total / 12, total >= 60 && peak > 0, peak / (total / 24) / 2)
  add('day', 'time', !!data.day, false, .5)
  add('found', 'taste', wf && wf.plays >= 5, wf && wf.plays >= 2, wf?.plays / 5)
  add('wavegenre', 'taste', wg?.name && wg.times >= 3, wg?.name && wg.times >= 2, wg?.times / 3)
  add('shift', 'taste', sh && sh.to.now - sh.to.was >= .2 && sh.weeks >= 6 && sh.weeks <= Math.ceil(data.days / 7), false, (sh ? sh.to.now - sh.to.was : 0) / .2)
  add('genres', 'taste', st.genres?.length > 0, false, .1)
  return list.sort((a, b) => b.tier - a.tier || b.score - a.score)
}

function plan(data) {
  if (data.quiet) return { facts: [], ask: null }
  const all = candidates(data), chosen = []
  const count = slot => chosen.filter(c => c.slot === slot).length
  const take = fits => all.forEach(c => { if (chosen.length < WANTED && !chosen.includes(c) && fits(c)) chosen.push(c) })
  SLOT_ORDER.forEach(slot => take(c => c.slot === slot && !count(slot)))
  take(c => count(c.slot) < 2)
  take(() => true)
  const share = data.artists[0] ? data.artists[0].minutes / data.minutes : 0
  ;[
    { id: 'perday', slot: 'time', score: 0, fits: data.minutes / data.days >= 5 },
    { id: 'devotion', slot: 'habit', score: 0, fits: share >= .03 }
  ].forEach(c => { if (c.fits && chosen.length < WANTED) chosen.push(c) })
  const asked = chosen.find(c => c.id === 'hour') || chosen.find(c => c.id === 'romance')
  const facts = SLOT_ORDER.flatMap(slot => chosen.filter(c => c.slot === slot))
  return { facts, ask: asked?.id ?? null }
}

const PLAN = ENV.report ? { facts: ENV.report.screens, ask: ENV.report.ask } : plan(DATA)

function running() {
  const chapterOf = slot => 2 + SLOT_ORDER.indexOf(slot)
  const order = [
    ['intro', 0], ['since', 0], ['rank', 0], ['minutes', 0], ['journey', 0], ['scratch', 1], ['podium', 1],
    ...PLAN.facts.flatMap(f => (SHOWS[f.id] ?? []).map(id => [id, chapterOf(f.slot)])),
    ['unpack', 5], ['tracks', 5], ['summary', 6], ['quiet', 7]
  ]
  const wantedOrder = ENV.report ? ENV.report.screens.map(s => [s.id, s.chapter]) : order
  return wantedOrder.flatMap(([id, chapter]) => {
    const scene = SCENES.find(s => s.id === id)
    const wanted = scene && (chapter >= 2 && chapter <= 4 || !scene.when || scene.when())
    return wanted ? [{ ...scene, chapter }] : []
  })
}

const story = running()
const chapters = [...new Set(story.map(s => s.chapter))]
const dots = byId('dots')
const brand = byId('brand')
const toast = byId('toast')
const muteButton = byId('mute')
const dotNodes = chapters.map(() => el(dots, '<div class="dot"><i></i></div>'))

let current = null, index = -1, held = false, toastTimer = null, time = 0

function say(message) {
  toast.textContent = message
  toast.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toast.classList.remove('on'), 2200)
}

function span() {
  const chapter = story[index].chapter
  const list = story.filter(s => s.chapter === chapter)
  return { dot: chapters.indexOf(chapter), pos: list.indexOf(story[index]), size: list.length }
}

const SUNG = ['romance', 'loyal', 'repeat', 'found', 'shift']
const songOf = id => id === 'repeat' ? DATA.moods.habit : DATA.moods[id]
const featured = PLAN.facts.find(f => SUNG.includes(f.id))?.id ?? 'repeat'
const score = () => audio.playlist([DATA.moods.opener, songOf(featured), DATA.tracks[0]].map(t => t?.key))

const playing = el(stage, '<div id="playing" aria-live="polite"></div>')
let shownKey = null
const swapPlaying = song => {
  const old = playing.lastElementChild
  const fresh = el(playing, `<div class="now">${img(song.cover, song.title)}<span><b>${esc(song.title)}</b><i>${esc(song.artist)}</i></span></div>`)
  if (!old) return
  const parts = node => [node.querySelector('.ph'), node.querySelector('b'), node.querySelector('i')]
  const far = (y, blur) => ({ opacity: 0, transform: `translateY(${y}px)`, filter: `blur(${blur}px)` })
  const rest = { opacity: 1, transform: 'none', filter: 'blur(0px)' }
  parts(old).forEach((node, i) => anim(node, [rest, far(12, 6)], { duration: 260, delay: i * 40, easing: 'ease-in', fill: 'both' }))
  parts(fresh).forEach((node, i) => anim(node, [far(-12, 6), rest], { duration: 420, delay: 80 + i * 40, easing: EASE.soft, fill: 'backwards' }))
  old.classList.add('gone')
  old.setAttribute('aria-hidden', 'true')
  setTimeout(() => old.remove(), 400)
}
el(stage, `<div id="hint"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.75 10.5V8a6.25 6.25 0 0 1 12.500 0v2.500"/><rect x="1.750" y="9.250" width="3" height="5" rx="1.500"/><rect x="11.250" y="9.250" width="3" height="5" rx="1.500"/></svg>${esc(T('intro_sound'))}</div>`)

const songs = () => [...DATA.artists.map(a => ({ key: a.key, title: a.track || a.name, artist: a.name, cover: a.img })), ...DATA.tracks, DATA.repeat, ...Object.values(DATA.moods)]
audio.describe(key => {
  const song = songs().find(item => item?.key === key)
  return song && { title: song.title, artist: song.artist, cover: art(song.cover, song.title) }
})

audio.listen(key => {
  const song = songs().find(item => item?.key === key)
  if (!song || shownKey === key) return
  shownKey = key
  swapPlaying(song)
  playing.classList.add('on')
})

const forget = () => Object.keys(ANSWERS).forEach(k => delete ANSWERS[k])

let step = 0
const report = () => current && ENV.progress?.({ scene: story[index].id, step, answers: { ...ANSWERS } })

function go(to, direction = 1) {
  if (to < 0 || to >= story.length) return
  const scene = story[to]
  const previous = current
  const flights = new Map()

  view.querySelectorAll('.scene.leaving').forEach(n => n.remove())
  if (previous) {
    previous.scope.dispose()
    previous.root.querySelectorAll('[data-share]').forEach(n => {
      const box = measure(n)
      const visible = box.x + box.w > 0 && box.x < 413 && +getComputedStyle(n.closest('.avatar-pos, .tile') || n).opacity > .05
      if (visible) flights.set(n.dataset.share, { box, node: n })
    })
  }

  index = to
  if (!to) forget()
  const root = el(view, '<div class="scene"></div>')
  const scope = new Scope()
  current = { root, scope, controls: null, duration: scene.auto || 0, elapsed: 0, fill: 0, base: 0, weight: 1 }
  const state = current

  const api = {
    next: () => { if (current === state) go(index + 1, 1) },
    dwell: ms => { state.base = 0; state.weight = 1; state.elapsed = 0; state.duration = ms },
    wait: () => { state.duration = 0 },
    step: (i, n) => { step = i; report(); state.duration = 0; state.base = i / n; state.weight = 1 / n; state.elapsed = 0 },
    share: () => share(),
    restart: () => { forget(); audio.rewind(); go(0, -1) }
  }

  stage.classList.toggle('opening', scene.id === 'intro')
  background.set(scene.bg)
  audio.scene(scene.id)
  score()
  const { dot } = span()
  dotNodes.forEach((d, i) => {
    d.classList.toggle('on', i === dot)
    d.firstChild.style.transform = 'scaleX(0)'
  })
  step = 0
  state.controls = scene.build(root, scope, api) || null
  report()

  const flown = new Set()
  root.querySelectorAll('[data-share]').forEach(n => {
    const from = flights.get(n.dataset.share)
    if (!from) return
    const end0 = measure(n)
    if (!end0.w || end0.x + end0.w < 0 || end0.x > 413) return
    flown.add(n.dataset.share)
    let p = n.parentElement
    while (p && p !== root) {
      p.getAnimations().forEach(a => { if (a.effect.getTiming().iterations === 1) a.finish() })
      p = p.parentElement
    }
    n.getAnimations().forEach(a => a.cancel())
    const end = measure(n)
    const k = end.w / (n.offsetWidth || end.w)
    anim(n, [
      { transformOrigin: '0 0', transform: `translate(${(from.box.x - end.x) / k}px,${(from.box.y - end.y) / k}px) scale(${from.box.w / end.w},${from.box.h / end.h})` },
      { transformOrigin: '0 0', transform: 'none' }
    ], { duration: 820, easing: EASE.soft, fill: 'backwards' })
  })

  if (previous) {
    const old = previous.root
    old.classList.add('leaving')
    old.querySelectorAll('[data-share]').forEach(n => { if (flown.has(n.dataset.share)) n.style.visibility = 'hidden' })
    old.querySelectorAll('[data-gloss]').forEach(n => n.remove())
    anim(old, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-22 * direction}px) scale(${direction > 0 ? 1.08 : .92})` }], { duration: 300, easing: 'ease-in' }).onfinish = () => old.remove()
  }
}

function next() {
  if (current.controls?.next?.()) return
  go(index + 1, 1)
}
function prev() {
  if (current.controls?.prev?.()) return
  go(index - 1, -1)
}

const chrome = a => a.effect?.target?.closest?.('.round,#brand,#toast,#dots,#playing')

function freeze() {
  for (const a of stage.getAnimations({ subtree: true })) {
    if (a.playState === 'running' && !chrome(a)) {
      a.pause()
      a.heldByStory = true
    }
  }
}

function pause(value) {
  if (held === value) return
  held = value
  if (value) freeze()
  else for (const a of stage.getAnimations({ subtree: true })) if (a.heldByStory) { a.heldByStory = false; a.play() }
  stage.classList.toggle('held', value)
  audio.pause(value)
}

const HOLD_MS = 220
let press = null, swallow = false, manual = false

stage.addEventListener('pointerdown', e => {
  audio.unlock()
  if (e.button || press || e.target.closest('.round')) return
  if (manual) { manual = false; pause(false); swallow = true; return }
  const p = press = { id: e.pointerId, x: e.clientX, y: e.clientY, hit: !!e.target.closest('button, [data-hit]'), drag: !!e.target.closest('[data-drag]'), held: false, moved: false }
  p.timer = setTimeout(() => { p.held = true; pause(true) }, HOLD_MS)
}, true)

listen(window, 'pointermove', e => {
  if (!press || e.pointerId !== press.id) return
  if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 10) return
  press.moved = true
  clearTimeout(press.timer)
  if (press.held && press.drag) pause(false)
}, true)

function release(e, cancelled) {
  if (!press || e.pointerId !== press.id) return
  const p = press
  press = null
  clearTimeout(p.timer)
  if (p.held) {
    pause(false)
    swallow = true
    setTimeout(() => swallow = false, 60)
    return
  }
  if (cancelled || p.hit) return
  const dx = (e.clientX - p.x) / scale, dy = (e.clientY - p.y) / scale
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? next() : prev()
  if (Math.abs(dy) > 30) return
  const r = stage.getBoundingClientRect()
  if ((e.clientX - r.left) / r.width < .3) prev()
  else next()
}
listen(window, 'pointerup', e => release(e, false), true)
listen(window, 'pointercancel', e => release(e, true), true)
for (const type of ['pointerup', 'touchend', 'click']) listen(window, type, () => audio.unlock(), true)
listen(window, 'click', e => {
  if (!swallow || e.composedPath()[0].closest?.('.round')) return
  swallow = false
  e.stopPropagation()
  e.preventDefault()
}, true)

listen(window, 'keydown', e => {
  audio.unlock()
  if (e.composedPath()[0].closest?.('#picker, input')) return
  e.stopPropagation()
  if (e.code === 'Escape') return void ENV.close?.()
  if (e.code === 'Space') { e.preventDefault(); manual = !held; pause(!held); return }
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  manual = false
  pause(false)
  e.key === 'ArrowRight' ? next() : prev()
})
listen(window, 'contextmenu', e => e.preventDefault())
listen(document, 'visibilitychange', () => {
  if (document.hidden) report()
  if (!manual) pause(document.hidden)
})

function showMute() {
  playing.classList.toggle('quiet', audio.muted)
  muteButton.classList.toggle('off', audio.muted)
  muteButton.setAttribute('aria-label', T(audio.muted ? 'aria_unmute' : 'aria_mute'))
}
muteButton.addEventListener('click', () => { audio.unlock(); audio.mute(); showMute() })
byId('close').addEventListener('click', () => {
  if (ENV.close) return ENV.close()
  if (index === 0) return say(T('toast_close'))
  go(0, -1)
})
byId('share').addEventListener('click', () => share())

function loadImage(src) {
  return new Promise((ok, fail) => {
    const i = new Image()
    i.crossOrigin = 'anonymous'
    i.onload = () => ok(i)
    i.onerror = fail
    i.src = src
  })
}

const CARD_BEAMS = [
  [[[-72, -140, 27], [-6, -30, 22], [50, 60, 18], [112, 170, 24], [150, 238, 28]], [1, 1, 1, .7, .5]],
  [[[52, -140, 11], [118, -30, 10], [172, 60, 9], [232, 170, 14], [269, 238, 17]], [1, 1, .9, .4, .2]],
  [[[146, -140, 17], [214, -30, 16], [270, 60, 15], [336, 170, 22], [377, 238, 26]], [1, 1, 1, .7, .5]],
  [[[282, -140, 14], [338, -30, 18], [384, 60, 24], [430, 170, 30], [458, 238, 34]], [1, 1, 1, .8, .6]]
]

function glyph(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')
  const K = 3.3, FAR = 4000
  const soft = (deviation, draw) => {
    g.save()
    g.shadowColor = '#000'
    g.shadowBlur = deviation * 2 * K
    g.shadowOffsetX = FAR
    g.translate(width / 2 - 196 * K - FAR, 460 - 72 * K)
    g.scale(K, K)
    g.fillStyle = '#000'
    draw()
    g.restore()
  }
  soft(11, () => {
    g.translate(196, 72)
    g.rotate(-.24)
    g.scale(15, 15)
    g.translate(-34, -652)
    g.fill(new Path2D(LOGO))
  })
  g.globalCompositeOperation = 'source-in'
  const light = g.createLinearGradient(0, 80, 0, 900)
  light.addColorStop(0, '#a6e36c')
  light.addColorStop(.5, '#86c44f')
  light.addColorStop(1, '#4d7a2a')
  g.fillStyle = light
  g.fillRect(0, 0, width, height)
  g.globalCompositeOperation = 'destination-out'
  for (const [spine, alpha] of CARD_BEAMS) {
    soft(9, () => {
      const top = spine[0][1], tall = spine[spine.length - 1][1] - top
      const density = g.createLinearGradient(0, top, 0, top + tall)
      spine.forEach(([, y], i) => density.addColorStop((y - top) / tall, `rgba(0,0,0,${alpha[i]})`))
      g.fillStyle = density
      g.beginPath()
      spine.forEach(([x, y, half]) => g.lineTo(x - half, y))
      Array.from(spine).reverse().forEach(([x, y, half]) => g.lineTo(x + half, y))
      g.fill()
    })
  }
  return canvas
}

const picture = (value, name) => Promise.resolve(jobs.get(value)).then(() => loadImage(art(value, name)))

async function poster() {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1920
  const g = c.getContext('2d')
  const track = DATA.tracks[0]
  const dim = 'rgba(255,255,255,.72)'
  g.fillStyle = '#0c0c0c'
  g.fillRect(0, 0, 1080, 1920)
  const write = (value, x, y, size, color = '#fff', max = 952, family = 'LX') => {
    g.fillStyle = color
    g.textAlign = 'left'
    let px = size
    do { g.font = `${px}px ${family}, sans-serif`; px -= 2 } while (g.measureText(value).width > max && px > size * .6)
    const chars = [...value]
    while (g.measureText(value).width > max && chars.length > 1) { chars.pop(); value = chars.join('').trimEnd() + '…' }
    g.fillText(value, x, y)
  }
  await document.fonts.ready
  const drawn = (value, name) => picture(value, name).catch(() => loadImage(placeholder(name)))
  const [faces, covers] = await Promise.all([DATA.artists.map(a => drawn(a.img, a.name)), DATA.tracks.map(t => drawn(t.cover, t.title))].map(all => Promise.all(all)))
  const glow = g.createRadialGradient(540, 560, 80, 540, 560, 1000)
  glow.addColorStop(0, '#263a1b')
  glow.addColorStop(.45, '#182311')
  glow.addColorStop(1, '#0c0c0c')
  g.fillStyle = glow
  g.fillRect(0, 0, 1080, 1920)
  g.drawImage(glyph(1080, 1300), 0, 0)
  const fade = g.createLinearGradient(0, 760, 0, 1240)
  fade.addColorStop(0, 'rgba(12,12,12,0)')
  fade.addColorStop(1, '#0c0c0c')
  g.fillStyle = fade
  g.fillRect(0, 760, 1080, 1160)
  g.save()
  g.translate(0, (5 - Math.min(5, Math.max(DATA.artists.length, DATA.tracks.length))) * 31)
  if (track) {
    const images = covers
    const k = 1.72, side = 260 * k, card = 186 * k
    g.save()
    g.translate(540, 575)
    FANS[images.length - 1].map((spot, i) => [spot, images[i]]).sort((a, b) => a[0][3] - b[0][3]).forEach(([[x, y, r], image]) => {
      g.save()
      g.translate(x * k, y * k)
      g.rotate(r * Math.PI / 180)
      g.beginPath()
      g.roundRect(-card / 2, -card / 2, card, card, 18 * k)
      g.clip()
      const cut = Math.min(image.width, image.height)
      g.drawImage(image, (image.width - cut) / 2, (image.height - cut) / 2, cut, cut, -card / 2, -card / 2, card, card)
      g.restore()
    })
    g.translate(-side / 2, -side / 2)
    g.beginPath()
    g.roundRect(0, 0, side, side, 12 * side / 152)
    g.clip()
    g.scale(side / 152, side / 152)
    paintMix(g, images[0], 'WRAPPED', DATA.year)
    g.restore()
    g.letterSpacing = '0px'
  }
  const total = spaced(DATA.minutes)
  g.fillStyle = '#fff'
  g.font = '100px LX'
  g.letterSpacing = '-4px'
  const wide = g.measureText(total), size = Math.min(290, 952 / (wide.actualBoundingBoxLeft + wide.actualBoundingBoxRight) * 100)
  g.font = `${size}px LX`
  g.letterSpacing = `${-.04 * size}px`
  const exact = g.measureText(total)
  g.fillText(total, 540 - (exact.actualBoundingBoxRight - exact.actualBoundingBoxLeft) / 2, 1062)
  g.letterSpacing = '0px'
  const since = P('minutes_since', DATA.minutes, { since: SINCE })
  g.font = '46px LX'
  write(since, Math.max(64, 540 - g.measureText(since).width / 2), 1138, 46, '#c4e8a8')
  const rows = [DATA.artists.map(a => a.name), DATA.tracks.map(t => t.title)].map(names => names.slice(0, 5))
  const small = [36, 35, 34, 33, 32].find(px => {
    g.font = `${px}px LX`
    return rows.flat().every(name => g.measureText(name).width <= 390 - px * 1.15)
  }) || 34
  const icon = small * 1.15, room = 390 - icon
  const trim = name => {
    g.font = `${small}px LX`
    const chars = [...name]
    while (g.measureText(name).width > room && chars.length > 1) { chars.pop(); name = chars.join('').trimEnd() + '…' }
    return name
  }
  const list = (x, label, names, images, radius) => {
    write(label, x, 1262, 34, dim, 448)
    names.forEach((name, i) => {
      write(String(i + 1), x, 1328 + i * 62, small, dim, 48)
      g.save()
      g.beginPath()
      g.roundRect(x + 48, 1328 + i * 62 - small * .36 - icon / 2, icon, icon, radius)
      g.clip()
      const image = images[i], cut = Math.min(image.width, image.height)
      g.drawImage(image, (image.width - cut) / 2, (image.height - cut) / 2, cut, cut, x + 48, 1328 + i * 62 - small * .36 - icon / 2, icon, icon)
      g.restore()
      write(trim(name), x + 60 + icon, 1328 + i * 62, small, '#fff', room + 8)
    })
  }
  list(64, T(DATA.artists.length > 1 ? 'sum_artists' : 'sum_artist'), rows[0], faces, icon / 2)
  list(568, T(DATA.tracks.length > 1 ? 'sum_tracks' : 'sum_track_one'), rows[1], covers, icon * .26)
  g.restore()
  g.font = '50px LX, sans-serif'
  const left = 540 - (62 + g.measureText('Liner Wrapped').width) / 2
  g.save()
  g.translate(left, 1688)
  g.scale(2.3, 2.3)
  g.translate(-24, -644)
  g.fillStyle = '#fff'
  g.fill(new Path2D(LOGO))
  g.restore()
  write('Liner Wrapped', left + 62, 1725, 50)
  return new Promise((ok, fail) => c.toBlob(b => b ? ok(b) : fail(new Error('poster')), 'image/png'))
}

async function share() {
  try {
    say(T('toast_making'))
    const blob = await poster()
    const file = new File([blob], `liner-wrapped-${DATA.year}.png`, { type: 'image/png' })
    if (ENV.share) return void await ENV.share(file)
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] })
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    say(T('toast_saved'))
  } catch (error) {
    if (error?.name !== 'AbortError') say(T('toast_failed'))
  }
}

const ambient = byId('ambient').getContext('2d')
const safe = el(ROOT, '<div style="position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)"></div>')

function resize() {
  const vw = ROOT.clientWidth, vh = ROOT.clientHeight
  const card = vw > 560 && vh > 500
  let height = 747
  if (card) scale = Math.min((vh - 40) / 747, (vw - 40) / 413)
  else {
    scale = Math.min(vw / 413, vh / 747)
    height = Math.max(747, vh / scale)
  }
  ROOT.classList.toggle('card', card)
  stage.style.height = height + 'px'
  stage.style.transform = `translate(${(vw - 413 * scale) / 2}px,${(vh - height * scale) / 2}px) scale(${scale})`
  const style = getComputedStyle(safe)
  const flat = card || ENV.framed, top = flat ? 0 : parseFloat(style.paddingTop) / scale, bottom = flat ? 0 : parseFloat(style.paddingBottom) / scale
  const spare = height - 747
  stage.style.setProperty('--safe-t', top + 'px')
  stage.style.setProperty('--safe-b', bottom + 'px')
  const shift = clamp(spare / 2 + (top - bottom) / 2, 0, spare)
  stage.style.setProperty('--dy', shift + 'px')
  stage.style.setProperty('--below', spare - shift + 'px')
  const dpr = Math.min(devicePixelRatio || 1, 2)
  const bg = byId('bg')
  bg.width = Math.round(413 * scale * dpr * .5)
  bg.height = Math.round(height * scale * dpr * .5)
  if (current) background.draw(0, time)
}
const watcher = new ResizeObserver(resize)
watcher.observe(ROOT)

function advance(dt) {
  const state = current
  time += dt
  state.scope.tick(dt, time)
  if (state !== current) return
  state.elapsed += dt
  const { dot, pos, size } = span()
  let inner
  if (state.duration) inner = state.base + state.weight * Math.min(1, state.elapsed / state.duration)
  else inner = state.base + state.weight * (state.weight < 1 ? 1 : Math.min(1, state.elapsed / 600))
  dotNodes[dot].firstChild.style.transform = `scaleX(${(pos + inner) / size})`
  if (ENV.query.has('still') || !state.duration || state.elapsed < state.duration) { state.due = 0; return }
  state.due ||= state.elapsed + audio.toBeat() * 1000
  if (state.elapsed < state.due) return
  state.duration = 0
  go(index + 1, 1)
}

const calm = matchMedia('(prefers-reduced-motion: reduce)')
function react(music) {
  const still = calm.matches || !music.live
  view.style.setProperty('--kick', still ? 0 : music.kick.toFixed(3))
  view.style.setProperty('--level', still ? 0 : music.level.toFixed(3))
  stage.classList.toggle('live', !still)
}

let last = performance.now(), frames = 0, alive = true, raf = 0
function loop(now) {
  if (!alive) return
  const dt = clamp(now - last, 0, 50)
  last = now
  if (held) freeze()
  else {
    advance(dt)
    const music = audio.pulse()
    react(music)
    background.draw(dt, time, music.kick)
    if (++frames % 6 === 0) ambient.drawImage(byId('bg'), 0, 0, 40, 40)
  }
  raf = requestAnimationFrame(loop)
}

function choose(key) {
  Object.assign(DATA, compose([key]))
  history.replaceState(null, '', `/${key}${location.search}`)
  const opening = story.findIndex(s => s.id === 'minutes')
  go(story[index]?.chapter === 0 || opening < 0 ? index : opening, 1)
}

const thumbnail = /ytimg\.com\/.+default\.(jpg|webp)/

async function squared(url) {
  const picture = await loadImage(url)
  const { naturalWidth: width, naturalHeight: height } = picture
  if (width / height < 1.2) return
  const side = width / height < 1.5 ? Math.round(height * .75) : height
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  canvas.getContext('2d').drawImage(picture, (width - side) / 2, (height - side) / 2, side, side, 0, 0, side, side)
  const square = canvas.toDataURL('image/jpeg', .92)
  await loadImage(square).then(i => i.decode?.()).catch(() => {})
  IMG[url] = square
}

const preloads = []
function prepare() {
  const covers = [...DATA.artists.map(a => a.img), ...DATA.tracks.map(t => t.cover), DATA.repeat?.cover, ...Object.values(DATA.moods).map(m => m?.cover)]
  for (const url of new Set(covers.filter(Boolean))) {
    if (!thumbnail.test(url)) {
      const image = new Image()
      image.onload = () => ready.add(image.src)
      image.src = url
      preloads.push(image)
      continue
    }
    const job = Promise.race([squared(url).catch(() => {}), new Promise(done => setTimeout(done, 2500))]).then(() => {
      jobs.delete(url)
      ROOT.querySelectorAll('img[data-src]').forEach(node => {
        if (node.dataset.src !== url) return
        node.removeAttribute('data-src')
        node.src = art(url)
      })
    })
    jobs.set(url, job)
  }
}

async function start() {
  ROOT.lang = LANG
  byId('close').setAttribute('aria-label', T('aria_close'))
  byId('share').setAttribute('aria-label', T('send'))
  resize()
  prepare()
  ENV.picker?.(choose)
  audio.warm([DATA.moods.opener?.key, ...[...DATA.artists].reverse().map(a => a.key), ...DATA.tracks.map(t => t.key), DATA.repeat?.key, ...Object.values(DATA.moods).map(m => m?.key)])
  showMute()
  byId('share').hidden = DATA.quiet
  await Promise.all([document.fonts.load('20px LX', 'Ая'), document.fonts.load('20px LM', 'Ая'), document.fonts.load('20px LS', 'Ая'), document.fonts.load('20px LW', T('intro_sound')), document.fonts.load('20px LV', 'Ая')]).catch(() => {})
  const wanted = ENV.saved?.scene ?? ENV.query.get('scene')
  const found = story.findIndex(s => s.id === wanted)
  if (!alive) return
  Object.assign(ANSWERS, ENV.saved?.answers)
  const back = found >= 0 ? ENV.saved?.step ?? 0 : 0
  go(found >= 0 ? found : 0)
  for (let i = 0; i < back; i++) current.controls?.next?.()
  raf = requestAnimationFrame(t => { last = t; raf = requestAnimationFrame(loop) })
  ENV.notices?.(say)
  ENV.expose?.({
    go: id => go(typeof id === 'number' ? id : story.findIndex(s => s.id === id)),
    next, prev, pause, choose, data: DATA, audio,
    scenes: story.map(s => s.id),
    get scene() { return story[index].id },
    get held() { return held }
  })
}
start()

function destroy() {
  alive = false
  cancelAnimationFrame(raf)
  watcher.disconnect()
  clearTimeout(toastTimer)
  clearTimeout(press?.timer)
  current?.scope.dispose()
  audio.destroy()
  undo.forEach(f => f())
}

return destroy
}
