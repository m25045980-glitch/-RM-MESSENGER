const express = require("express");
const http = require("http");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { Server } = require("socket.io");

const app = express(), server = http.createServer(app);
const PORT = process.env.PORT || 3000, SECRET = process.env.JWT_SECRET;
if (!SECRET) throw new Error("Set JWT_SECRET in Render environment variables.");
app.use(cors());
app.use(express.json({limit:"1mb"}));

// Starter only: in-memory data is erased on restart. Add persistent DB before public use.
const users = new Map(), byId = new Map(), histories = new Map(), online = new Map();
const key = (a,b) => [a,b].sort().join(":");
const tokenFor = u => jwt.sign({sub:u.id,username:u.username}, SECRET, {expiresIn:"7d"});
const safe = u => ({id:u.id,username:u.username});
function auth(req,res,next) {
  try { req.user = jwt.verify((req.headers.authorization||"").replace(/^Bearer /,""), SECRET); next(); }
  catch { res.status(401).json({error:"لطفاً دوباره وارد شوید."}); }
}
app.get("/",(_q,s)=>s.send("RM MESSENGER server is running."));
app.get("/health",(_q,s)=>s.json({ok:true,service:"RM MESSENGER"}));
app.post("/api/register",async(req,res)=>{
  const username=String(req.body.username||"").trim().toLowerCase(), password=String(req.body.password||"");
  if(!/^[a-z0-9_]{3,20}$/.test(username)) return res.status(400).json({error:"نام کاربری باید ۳ تا ۲۰ حرف انگلیسی، عدد یا _ باشد."});
  if(password.length<8) return res.status(400).json({error:"رمز عبور باید حداقل ۸ کاراکتر باشد."});
  if(users.has(username)) return res.status(409).json({error:"این نام کاربری قبلاً ثبت شده است."});
  const u={id:crypto.randomUUID(),username,passwordHash:await bcrypt.hash(password,12)};
  users.set(username,u); byId.set(u.id,u); res.status(201).json({token:tokenFor(u),user:safe(u)});
});
app.post("/api/login",async(req,res)=>{
  const u=users.get(String(req.body.username||"").trim().toLowerCase());
  if(!u||!(await bcrypt.compare(String(req.body.password||""),u.passwordHash))) return res.status(401).json({error:"نام کاربری یا رمز عبور اشتباه است."});
  res.json({token:tokenFor(u),user:safe(u)});
});
app.get("/api/users/search",auth,(req,res)=>{
  const q=String(req.query.q||"").trim().toLowerCase();
  res.json(q.length<2?[]:[...users.values()].filter(u=>u.id!==req.user.sub&&u.username.includes(q)).slice(0,20).map(safe));
});
app.get("/api/messages/:username",auth,(req,res)=>{
  const other=users.get(String(req.params.username).toLowerCase());
  if(!other) return res.status(404).json({error:"کاربر پیدا نشد."});
  res.json(histories.get(key(req.user.sub,other.id))||[]);
});
const io=new Server(server,{cors:{origin:true}});
io.use((socket,next)=>{try{socket.user=jwt.verify(socket.handshake.auth?.token,SECRET);next();}catch{next(new Error("unauthorized"));}});
io.on("connection",socket=>{
  const uid=socket.user.sub; online.set(uid,(online.get(uid)||0)+1); socket.join("user:"+uid); io.emit("presence",{userId:uid,online:true});
  socket.on("private_message",p=>{
    const recipient=users.get(String(p?.to||"").trim().toLowerCase()), text=String(p?.text||"").trim();
    if(!recipient||!text||text.length>4000) return;
    const msg={id:crypto.randomUUID(),from:socket.user.username,to:recipient.username,text,createdAt:new Date().toISOString()};
    const k=key(uid,recipient.id), h=histories.get(k)||[]; h.push(msg); histories.set(k,h.slice(-500));
    io.to("user:"+recipient.id).emit("private_message",msg); socket.emit("private_message",msg);
  });
  socket.on("disconnect",()=>{const n=(online.get(uid)||1)-1;if(n<=0){online.delete(uid);io.emit("presence",{userId:uid,online:false});}else online.set(uid,n);});
});
server.listen(PORT,()=>console.log("RM MESSENGER listening on "+PORT));
