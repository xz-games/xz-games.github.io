// Torque Works • data & assembly rules. A build is a map of slot -> variant.
'use strict';
const TW = (() => {
const chapters = [
 ['车架','Frame'], ['行走','Wheels'], ['发动机','Engine'], ['变速箱','Gearbox'], ['操控','Controls'], ['工具','Tools']
];
const parts=[], slots={};
function slot(group,id,zh,en,need,lesson,english,choices=[1]){
 const p={group,id,name:[zh,en],needs:need?need.split(' '):[],lesson:[lesson,english],choices};
 slots[id]=p;parts.push(p)
}
slot(0,'left','左纵梁','Left rail','','车架从一根纵梁开始。拖动画面能绕车观察，双指或滚轮缩放。','Start with a long load-bearing beam. Drag to orbit, pinch or scroll to zoom.');
slot(0,'right','右纵梁','Right rail','','两根平行的纵梁承受车身和发动机的重量。','The two parallel rails carry the weight of the engine and body.');
slot(0,'nose','前横梁','Front crossbar','left right','横梁连接两侧纵梁。这里也预留了工具的安装座。','Tie both rails together. This crossbar also holds the front tool mount.');
slot(0,'tail','后横梁','Rear crossbar','left right','合上车尾，梯形车架就有了稳定的安装点。','Close the ladder frame with the rear support and tail lamps.');
slot(1,'front','转向前桥','Front axle','nose tail','前轮可以绕转向节偏转。稍后用方向盘和拉杆带动它们。','The front wheels pivot on steering knuckles. Link them to a steering wheel later.');
slot(1,'rear','驱动后桥','Rear axle','nose tail','后桥中央的差速器把动力传给两轮，转弯时允许两轮转速不同。','The differential sends power to both rear wheels while allowing different speeds in turns.');
for(const [id,label,en,need] of [['lf','左前轮','Front left','front'],['rf','右前轮','Front right','front'],['lr','左后轮','Rear left','rear'],['rr','右后轮','Rear right','rear']])
 slot(1,id,label,en,need,'公路胎滚阻低，越野胎在沙地和转弯时抓地更强。四个轮子都要装。','Road tires roll faster. Off-road tires grip better in sand and turns. Fit all four.',[1,2]);
slot(2,'block','气缸体','Cylinder block','nose tail','气缸体给活塞导向。双缸轻巧，四缸提供更多动力。壳体开窗方便看内部。','The block guides the pistons. Two cylinders save weight, four give more power. The cutaway reveals the mechanism.',[2,4]);
slot(2,'crank','曲轴','Crankshaft','block','曲柄销偏离主轴中心。连杆推拉它时，曲轴就会旋转。','The crank pins sit off the shaft axis. A push on a pin creates a turning moment.');
slot(2,'rod','连杆组','Connecting rods','crank','连杆一端绕曲柄销转，另一端跟着活塞上下移动。','Each rod follows a crank pin at one end and a sliding piston at the other.');
slot(2,'piston','活塞组','Pistons','rod','燃气膨胀推动活塞，连杆把直线运动转成曲轴的旋转。点「运转」观察。','Expanding gas pushes the pistons. The rods turn linear motion into rotation. Try Run.');
slot(2,'head','缸盖与进排气','Cylinder head','piston','四冲程依次为进气、压缩、做功、排气。曲轴转两圈，单缸完成一轮。','Intake, compression, power, exhaust. A four-stroke cycle takes two crank revolutions.');
slot(2,'fly','飞轮与离合器','Flywheel & clutch','head','飞轮储存转动能量，离合器接通或断开动力。现在可以把本章存为 def。','The flywheel stores rotational energy. The clutch connects or disconnects power. Save this chapter as a def.');
slot(3,'input','输入轴','Input shaft','fly','从离合器接出输入轴。要自己装上齿轮，空轴还不能改变转速。','The clutch drives the input shaft. A bare shaft cannot change speed.');
slot(3,'output','输出轴','Output shaft','input','两轴中心距固定。这里的齿轮模数一样，一对齿数之和要等于 40。','Shaft spacing is fixed. With our common tooth size the tooth counts must add up to 40.');
slot(3,'pin1','一挡主动轮','1st driver','input output','小齿轮带大齿轮时，输出更慢、扭矩更大。选小一点，起步更有力。','A small driver turns a large gear slowly with more torque. Fewer teeth give a stronger launch.',[12,14,16]);
slot(3,'gear1','一挡从动轮','1st driven gear','pin1','用 40 减去主动轮齿数。传动比 = 从动齿数 ÷ 主动齿数。','Subtract the driver teeth from 40. Ratio = driven teeth ÷ driver teeth.',[24,26,28]);
slot(3,'pin2','二挡主动轮','2nd driver','input output','为高速挡装一个更大的主动轮，车速上限提高，轮上扭矩降低。','Use a larger driver for higher top speed at the cost of wheel torque.',[20,22,24]);
slot(3,'gear2','二挡从动轮','2nd driven gear','pin2','选能和主动轮啮合的齿轮。两轮齿数相同，转速大小就相同。','Choose a matching gear. Equal tooth counts give equal speeds in opposite directions.',[16,18,20]);
slot(3,'dog','换挡接合套','Shift sleeve','gear1 gear2','常啮合齿轮一直转。接合套只把其中一个从动轮锁到输出轴上。试着换挡。','Both pairs spin. The sleeve locks just one driven gear to the output shaft. Try shifting.');
slot(3,'shaft','万向传动轴','Drive shaft','dog rear','万向节允许传动轴倾斜，把变速箱的动力送到后桥。','Universal joints transmit torque at an angle from the gearbox to the rear axle.');
slot(4,'rack','转向拉杆','Steering linkage','front','拉杆左右移动，通过转向节带动两个前轮改变方向。','The rack moves sideways, steering both front wheels through their knuckles.');
slot(4,'steer','方向盘与转向柱','Steering wheel','rack','转向柱把方向盘的旋转传给齿轮齿条机构。试车时用方向键或触屏转向。','The steering column drives a rack and pinion. Use the arrow keys or touch controls on the track.');
slot(4,'cab','座椅与防滚架','Seat & roll cage','nose tail','装好座椅和防滚架就能试车。切换颜色，或继续加装车头工具。','Fit the seat and roll cage. Pick a paint color or add a powered tool.',[1,2,3,4]);
slot(5,'tool','车头挂件','Front attachment','nose shaft','钻头靠近矿石后按住工具键破岩。电磁铁能把附近的钢箱吸回车头。','Hold Tool near ore to drill it. The magnet pulls nearby steel crates to the front.',[1,2]);
const required=parts.filter(p=>p.group<5);
const missing=(b,p)=>p.needs.filter(k=>!b[k]);
function mismatch(b,id,n){
 const match={pin1:'gear1',gear1:'pin1',pin2:'gear2',gear2:'pin2'}[id];
 return match&&b[match]&&b[match]+n!==40?40-b[match]:0
}
function valid(b){return b && typeof b==='object' && !Array.isArray(b) && Object.entries(b).every(([k,v])=>{
 const p=slots[k];return p&&parts.includes(p)&&p.choices.includes(v)&&!missing(b,p).length&&!mismatch(b,k,v)
})}
function remove(b,id){
 const rest={...b};delete rest[id];
 for(const p of parts)if(rest[p.id]&&missing(rest,p).length)delete rest[p.id];
 return rest
}
function apply(b,def){
 const out={...b,...def};
 for(const p of parts)if(out[p.id]){
  const miss=missing(out,p);
  if(miss.length)return {missing:miss};
  if(mismatch(out,p.id,out[p.id]))return {conflict:p.id};
 }
 return valid(out)?{out}:{conflict:true}
}
const ratio=(b,g)=>b['gear'+g]/b['pin'+g]||1;
function specs(b,g){
 const grip=['lf','rf','lr','rr'].reduce((n,k)=>n+(b[k]===2?.25:0),0);
 const r=ratio(b,g), torque=(b.block===4?124:86)*r;
 return {grip,ratio:r,torque, vmax:Math.min(36,25/r)*(1-.09*grip)*(b.tool?.94:1), accel:torque/19*(b.block===4?.91:1)*(b.tool?.86:1)}
}
const sample=Object.fromEntries(parts.map(p=>[p.id,({block:4,pin1:12,gear1:28,pin2:22,gear2:18,lf:2,rf:2,lr:2,rr:2})[p.id]||p.choices[0]]));
return {parts,chapters,slots,required,missing,mismatch,valid,remove,apply,ratio,specs,sample};
})();
