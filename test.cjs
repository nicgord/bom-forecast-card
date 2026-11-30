const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
class Element {
 constructor(){this.children=[];this.scrollLeft=0;this.attrs={};this.listeners={};this.style={};}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,v){this.listeners[k]=v;}
 querySelector(k){return (this.nodes??={})[k]??((this.nodes)[k]=new Element());}
}
let Card;
class Host {attachShadow(){this.shadowRoot=new Element();} get isConnected(){return false;}}
const context={HTMLElement:Host,document:{createElement:()=>new Element()},customElements:{get:()=>undefined,define:(name,c)=>{if(name==="bom-forecast-card")Card=c}},window:{},Intl,Date,setInterval,clearInterval,console};
vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"bom-forecast-card.js"),"utf8"),context);
const card=new Card();card._hass={config:{time_zone:"Australia/Brisbane"},states:{"weather.aspley_hourly":{state:"sunny",attributes:{temperature_unit:"°C",wind_speed_unit:"km/h"}}}};
assert.equal(card._parts("2026-12-01T07:00:00").hour,7);
assert.equal(card._parts("2026-11-30T21:00:00Z").hour,7);
assert.equal(card._parts("2026-11-30T21:00:00Z").day,"2026-12-01");
assert.equal(card._parts("invalid"),null);
assert.equal(card._number(null),"—");
assert.equal(card._bearing(135),"SE");
card._day=offset=>["2026-11-30","2026-12-01","2026-12-02"][offset];
card.setConfig({entity:"weather.aspley_hourly",start_hour:7,end_hour:22,default_day:1,days:3});
card._forecast=Array.from({length:24},(_,h)=>({datetime:"2026-12-01T"+String(h).padStart(2,"0")+":00:00",condition:"sunny",temperature:24,wind_speed:15,wind_bearing:"SE"}));
card._render();
const hours=card.shadowRoot.querySelector(".hours").children;
assert.equal(card.shadowRoot.querySelector(".hours").hidden,true);
assert.equal(card.shadowRoot.querySelector(".daily-description").hidden,true);
card.shadowRoot.querySelector(".summary").listeners.click({target:{closest:()=>null}});
assert.equal(card.shadowRoot.querySelector(".hours").hidden,false);
assert.equal(card.shadowRoot.querySelector(".daily-description").hidden,false);
card.shadowRoot.querySelector(".summary").listeners.keydown({target:{closest:()=>null},key:"Enter",preventDefault(){}});
assert.equal(card.shadowRoot.querySelector(".hours").hidden,true);
assert.equal(hours.length,16);
assert.equal(hours[0].children[0].textContent,"7 am");
assert.equal(hours.at(-1).children[0].textContent,"10 pm");
assert.equal(hours[0].children[2].textContent,"24°");
assert.equal(hours[0].children[3].children[0].attrs.icon,"mdi:weather-windy");
assert.equal(hours[0].children[3].children[1].textContent,"15");
assert.equal(hours[0].children.length,4);
card._dailyForecast=[{datetime:"2026-12-01T00:00:00",condition:"sunny",templow:20,temperature:27,precipitation_probability:30}];
card._render();
assert.equal(card.shadowRoot.querySelector(".daily").textContent,"☀️ Sunny · 27°");
card._config.description_entities=["sensor.today_text","sensor.tomorrow_text"];
card._hass.states["sensor.tomorrow_text"]={state:"Partly cloudy. Slight chance of a shower in the morning."};
card._render();
assert.equal(card.shadowRoot.querySelector(".daily-description").textContent,"Partly cloudy. Slight chance of a shower in the morning.");
let dayClickStopped=false;
const expandedBeforeDay=card._expanded;
card.shadowRoot.querySelector(".tabs").children[0].listeners.click({stopPropagation(){dayClickStopped=true;}});
assert.equal(dayClickStopped,true);
assert.equal(card._expanded,expandedBeforeDay);
assert.equal(card.shadowRoot.querySelector(".daily-description").textContent,"");
assert.equal(card._dayOffset,0);
assert.equal(card.shadowRoot.querySelector(".hours").children[0].className,"message");
console.log("Passed: Brisbane timestamps, missing data, 7am–10pm filtering, temperature/wind, and day switching.");


