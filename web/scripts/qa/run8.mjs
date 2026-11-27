import * as c from "./cdp.mjs";
await c.launch();
try{
for(const sch of ["light","dark"]){await c.setup(sch);
await c.goto("/research/TATAPOWER",1800);await c.shot("rp_top_"+sch,false);
await c.ev(`document.querySelector('ul button[aria-expanded="false"]').click()`);await c.sleep(300);
await c.ev(`window.scrollTo(0,500)`);await c.sleep(300);await c.shot("rp_exp_"+sch,false);
await c.ev(`window.scrollTo(0,document.body.scrollHeight)`);await c.sleep(300);await c.shot("rp_bottom_"+sch,false);
}
await c.setup("light");await c.goto("/research/DMART",1800);await c.shot("rp_dmart",false);
await c.goto("/research/TCS",1800);await c.shot("rp_tcs",false);
}finally{await c.close()}
