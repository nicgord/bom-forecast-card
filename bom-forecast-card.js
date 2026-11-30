class BomForecastCard extends HTMLElement {
  static getConfigElement(){return document.createElement("bom-forecast-card-editor");}
  static getStubConfig(hass){
    const weather=Object.keys(hass?.states||{}).filter(id=>id.startsWith("weather."));
    return {entity:weather.find(id=>id.endsWith("_hourly"))||weather[0]||"",daily_entity:weather.find(id=>!id.endsWith("_hourly"))||weather[0]||"",days:4,default_day:0,start_hour:7,end_hour:22};
  }
  constructor() {
    super(); this.attachShadow({mode:"open"}); this._expanded=false; this._forecast=[]; this._dailyForecast=[]; this._dayOffset=1; this._generation=0;
    this.shadowRoot.innerHTML = '<style>:host{display:block;min-width:0}ha-card{padding:8px 10px 6px;overflow:hidden}.header{display:flex;align-items:center;justify-content:space-between;gap:8px}.title{font-size:16px;font-weight:600}.source{font-size:11px;color:var(--secondary-text-color)}.tabs-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 8px}.tabs{display:flex;gap:2px;flex:0 1 auto;min-width:0;max-width:65%;overflow-x:auto;scrollbar-width:thin;padding:3px;border-radius:10px;background:var(--secondary-background-color,rgba(127,127,127,.08))}button{flex:0 0 auto;font:inherit;cursor:pointer;border:0;background:transparent;color:var(--secondary-text-color);border-radius:7px;padding:7px 9px;white-space:nowrap;font-size:13px;min-height:34px}button[aria-pressed=true]{background:var(--ha-card-background,var(--card-background-color,#fff));color:var(--primary-color);box-shadow:0 1px 3px rgba(0,0,0,.12);font-weight:600}button:focus-visible,.hours:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}.date-line{display:flex;justify-content:space-between;align-items:center;gap:6px 12px;flex-wrap:wrap;margin-bottom:6px}.date{font-size:12px;color:var(--secondary-text-color)}.daily{position:relative;box-sizing:border-box;flex:1 1 auto;min-width:0;font-size:19px;font-weight:600;line-height:1.35;text-align:left;white-space:normal;color:var(--primary-text-color)}.daily-description{font-size:14px;line-height:1.4;text-align:left;color:var(--secondary-text-color);margin:0 0 4px}.daily-description:empty{display:none}.summary{cursor:pointer}.daily:focus-visible,.daily-description:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}.hours[hidden]{display:none}.hours{display:flex;overflow-x:auto;gap:6px;scroll-snap-type:x proximity;padding:0 0 6px;overscroll-behavior-x:contain;scrollbar-width:thin}.hour{flex:0 0 70px;text-align:center;scroll-snap-align:start;border-radius:10px;background:var(--secondary-background-color,rgba(127,127,127,.07));padding:6px 2px}.time{font-size:11px;color:var(--secondary-text-color)}.moon-icon{display:inline-flex;width:27px;height:27px;vertical-align:middle;margin-right:3px}.moon-icon svg{width:100%;height:100%}.condition .moon-icon{margin-right:0}.condition{font-size:24px;line-height:30px}.temperature{font-size:18px;font-weight:600;line-height:24px}.wind{display:flex;justify-content:center;align-items:center;gap:3px;font-size:12px;line-height:18px}.wind ha-icon{--mdc-icon-size:14px;width:14px;height:14px;color:var(--secondary-text-color)}.missing{opacity:.48}.foot{display:flex;justify-content:space-between;gap:6px;font-size:10px;color:var(--secondary-text-color);margin-top:2px}.message{padding:15px 0;font-size:13px;color:var(--secondary-text-color)}@media(prefers-reduced-motion:reduce){.hours{scroll-behavior:auto}}</style><ha-card><div class="summary"><div class="tabs-row"><div class="daily" role="button" tabindex="0" aria-label="Show hourly forecast" aria-expanded="false"></div><div class="tabs" role="group" aria-label="Forecast day"></div></div><div class="daily-description" role="button" tabindex="0" aria-label="Show hourly forecast" aria-expanded="false"></div></div><div class="hours" hidden tabindex="0" role="region" aria-label="Hourly forecast, scroll horizontally"></div></ha-card>';
    const toggle=()=>{this._expanded=!this._expanded;this._render();};
    const summary=this.shadowRoot.querySelector('.summary');
    summary.addEventListener('click',event=>{if(!event.target.closest('.tabs'))toggle();});
    summary.addEventListener('keydown',event=>{if(!event.target.closest('.tabs')&&(event.key==='Enter'||event.key===' ')){event.preventDefault();toggle();}});
  }
  setConfig(config) {
    if (!config.entity) throw new Error("A weather entity is required");
    const changed=this._config?.entity!==config.entity||this._config?.daily_entity!==config.daily_entity;
    this._config={start_hour:7,end_hour:22,default_day:0,days:4,...config};
    if(!Number.isInteger(this._config.days)||this._config.days<1||this._config.days>8)throw new Error("Days must be between 1 and 8");
    if(!Number.isInteger(this._config.default_day)||this._config.default_day<0||this._config.default_day>=this._config.days)throw new Error("Default day must be within the displayed days");
    if(!Number.isInteger(this._config.start_hour)||!Number.isInteger(this._config.end_hour)||this._config.start_hour<0||this._config.end_hour>23||this._config.start_hour>this._config.end_hour) throw new Error("Invalid start/end hours");
    this._dayOffset=this._config.default_day;
    if(changed) this._stop(); this._render(); this._subscribe();
  }
  set hass(hass) {
    const changed=this._hass?.connection!==hass.connection;
    this._hass=hass;
    if(changed) this._stop();
    this._subscribe();
    const state=hass.states[this._config?.entity];
    const signature=JSON.stringify([hass.config?.time_zone,state?.state,state?.attributes?.temperature_unit,state?.attributes?.wind_speed_unit,this._config?.description_entities?.map(id=>hass.states[id]?.state)]);
    if(signature!==this._signature){this._signature=signature;this._render();}
  }
  connectedCallback(){ this._timer=setInterval(()=>{this._render();this._subscribe();},60000);this._subscribe(); }
  disconnectedCallback(){clearInterval(this._timer);this._stop();}
  _stop(){this._generation++;if(this._unsubscribe){this._unsubscribe();this._unsubscribe=null;}if(this._dailyUnsubscribe){this._dailyUnsubscribe();this._dailyUnsubscribe=null;}this._pending=false;this._dailyPending=false;this._retryAfter=0;this._dailyRetryAfter=0;}
  _subscribe(){
    this._subscribeDaily();
    if(!this.isConnected||!this._hass||!this._config||this._unsubscribe||this._pending||Date.now()<(this._retryAfter||0)) return;
    const generation=this._generation;this._pending=true;
    this._hass.connection.subscribeMessage(event=>{
      if(generation!==this._generation)return;
      this._forecast=Array.isArray(event.forecast)?event.forecast:[];this._error="";this._render();
    },{type:"weather/subscribe_forecast",entity_id:this._config.entity,forecast_type:"hourly"}).then(unsubscribe=>{
      if(generation!==this._generation||!this.isConnected){unsubscribe();return;}
      this._unsubscribe=unsubscribe;this._pending=false;
    }).catch(error=>{
      if(generation!==this._generation)return;
      this._pending=false;this._retryAfter=Date.now()+30000;this._error=error.message||"Hourly forecast unavailable";this._render();
    });
  }
  _subscribeDaily(){
    if(!this.isConnected||!this._hass||!this._config?.daily_entity||this._dailyUnsubscribe||this._dailyPending||Date.now()<(this._dailyRetryAfter||0))return;
    const generation=this._generation;this._dailyPending=true;
    this._hass.connection.subscribeMessage(event=>{
      if(generation!==this._generation)return;
      this._dailyForecast=Array.isArray(event.forecast)?event.forecast:[];this._dailyError=false;this._render();
    },{type:"weather/subscribe_forecast",entity_id:this._config.daily_entity,forecast_type:"daily"}).then(unsubscribe=>{
      if(generation!==this._generation||!this.isConnected){unsubscribe();return;}
      this._dailyUnsubscribe=unsubscribe;this._dailyPending=false;
    }).catch(()=>{
      if(generation!==this._generation)return;
      this._dailyPending=false;this._dailyRetryAfter=Date.now()+30000;this._dailyError=true;this._render();
    });
  }
  _zone(){return this._hass?.config?.time_zone||"Australia/Brisbane";}
  _parts(value){
    if(typeof value==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(value)){
      return {day:value.slice(0,10),hour:Number(value.slice(11,13))};
    }
    const date=value instanceof Date?value:new Date(value);if(!Number.isFinite(date.getTime()))return null;
    const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:this._zone(),year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(date).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
    return {day:parts.year+"-"+parts.month+"-"+parts.day,hour:Number(parts.hour)};
  }
  _day(offset){const date=new Date(this._parts(new Date()).day+"T12:00:00Z");date.setUTCDate(date.getUTCDate()+offset);return date.toISOString().slice(0,10);}
  _moon(){
    const icon=this._element("span","moon-icon");
    icon.setAttribute("role","img");icon.setAttribute("aria-label","Clear night");
    icon.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.6 8.6 0 1 1 9.8 3.5a7.2 7.2 0 0 0 10.7 10.7Z" fill="#9ebce6" stroke="#789bc9" stroke-width=".55" stroke-linejoin="round"/><path d="m17.8 1.6.65 2.05 2.05.65-2.05.65-.65 2.05-.65-2.05-2.05-.65 2.05-.65Z" fill="#acc9ee"/><path d="m21.1 7.3.4 1.25 1.25.4-1.25.4-.4 1.25-.4-1.25-1.25-.4 1.25-.4Z" fill="#c0d6f2"/></svg>';
    return icon;
  }
  _element(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e;}
  _bearing(value){
    if(typeof value==="number"&&Number.isFinite(value)){const directions=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];return directions[Math.round(value/22.5)%16];}
    return typeof value==="string"?value:"";
  }
  _number(value){return value!==null&&value!==undefined&&Number.isFinite(Number(value))?String(Math.round(Number(value))):"—";}
  _render(){
    if(!this._config)return;
    const root=this.shadowRoot,scroller=root.querySelector(".hours"),saved=scroller.scrollLeft;
    scroller.hidden=!this._expanded;
    root.querySelector('.daily-description').hidden=!this._expanded;
    root.querySelector('.tabs-row').style.marginBottom=this._expanded?'8px':'0';
    for(const selector of [".daily",".daily-description"]){const button=root.querySelector(selector);button.setAttribute("aria-expanded",String(this._expanded));button.setAttribute("aria-label",this._expanded?"Hide hourly forecast":"Show hourly forecast");}
    const tabs=root.querySelector(".tabs");tabs.replaceChildren();
    for(let offset=0;offset<Math.max(1,Math.min(8,this._config.days||3));offset++){
      const key=this._day(offset),label=offset===0?"Today":offset===1?"Tomorrow":new Intl.DateTimeFormat("en-AU",{weekday:"short",timeZone:"UTC"}).format(new Date(key+"T12:00:00Z"));
      const button=this._element("button","",label);button.type="button";button.setAttribute("aria-pressed",String(offset===this._dayOffset));
      button.addEventListener("click",event=>{event.stopPropagation();this._dayOffset=offset;scroller.scrollLeft=0;this._render();});tabs.append(button);
    }
    const day=this._day(this._dayOffset);
    const description=this._hass?.states[this._config.description_entities?.[this._dayOffset]]?.state;
    root.querySelector(".daily-description").textContent=description&&!["unknown","unavailable"].includes(description)?description:"";
    const daily=this._dailyForecast.find(row=>this._parts(row.datetime)?.day===day);
    const conditions={sunny:["☀️","Sunny"],"clear-night":["☾","Clear"],partlycloudy:["🌤️","Partly cloudy"],cloudy:["☁️","Cloudy"],rainy:["🌧️","Rain"],pouring:["🌧️","Heavy rain"],lightning:["🌩️","Storms"],"lightning-rainy":["⛈️","Storms"],fog:["🌫️","Fog"],windy:["💨","Windy"],"windy-variant":["🌬️","Windy"],hail:["🌨️","Hail"],snowy:["❄️","Snow"],"snowy-rainy":["🌨️","Sleet"],exceptional:["⚠️","Exceptional"]};
    const summary=root.querySelector(".daily");
    if(daily){
      const condition=conditions[daily.condition]||["",daily.condition||"Forecast"];
      const temperatures=daily.temperature!=null?this._number(daily.temperature)+"°":"";
      if(daily.condition==="clear-night"){
        summary.textContent="";summary.append(this._moon(),this._element("span","","Clear"+(temperatures?" · "+temperatures:"")));
      }else{summary.textContent=condition.join(" ") + (temperatures?" · "+temperatures:"");}
      summary.title=daily.precipitation_probability!=null?daily.precipitation_probability+"% chance of rain":"BOM daily forecast";
    }else{summary.textContent=this._dailyError?"Daily forecast unavailable":"";summary.title="";}
    const state=this._hass?.states[this._config.entity],units=state?.attributes||{};
    scroller.replaceChildren();
    if(this._error||!this._forecast.length){scroller.append(this._element("div","message",this._error||"Loading hourly forecast…"));return;}
    const records=new Map();
    for(const row of this._forecast){const p=this._parts(row.datetime);if(p?.day===day)records.set(p.hour,row);}
    const icons={"sunny":"☀️","clear-night":"☾","partlycloudy":"🌤️","cloudy":"☁️","rainy":"🌧️","pouring":"🌧️","lightning":"🌩️","lightning-rainy":"⛈️","fog":"🌫️","windy":"💨","windy-variant":"🌬️","hail":"🌨️","snowy":"❄️","snowy-rainy":"🌨️","exceptional":"⚠️"};
    if(!records.size){scroller.append(this._element("div","message","Daily forecast only — BOM hourly detail is not available this far ahead."));return;}
    let shown=0;
    const currentHour=this._parts(new Date()).hour;
    for(let hour=this._config.start_hour;hour<=this._config.end_hour;hour++){
      const row=records.get(hour),condition=row?.condition||"";
      if(this._dayOffset===0&&(!row||hour<currentHour))continue;
      shown++;
      const cell=this._element("div","hour"+(row?"":" missing"));
      cell.append(this._element("div","time",(hour%12||12)+(hour<12?" am":" pm")));
      const icon=this._element("div","condition",row?(icons[condition]||"—"):"—");if(condition==="clear-night"){icon.textContent="";icon.append(this._moon());}icon.setAttribute("role","img");icon.setAttribute("aria-label",condition.replaceAll("-"," ")||"No forecast");cell.append(icon);
      cell.append(this._element("div","temperature",row?this._number(row.temperature)+"°":"—"));
      const wind=this._element("div","wind");
      const windIcon=this._element("ha-icon");windIcon.setAttribute("icon","mdi:weather-windy");windIcon.setAttribute("aria-hidden","true");
      wind.append(windIcon,this._element("span","",row?this._number(row.wind_speed):"—"));cell.append(wind);
      cell.title=row?condition.replaceAll("-"," ")+"; wind "+this._number(row.wind_speed)+" "+(units.wind_speed_unit||"km/h")+(row.wind_gust_speed!=null?"; gusts "+this._number(row.wind_gust_speed):""):"Forecast not provided for this hour";
      scroller.append(cell);
    }
    if(!shown)scroller.append(this._element("div","message","No remaining forecast hours today in the selected range. Choose another day."));
    scroller.scrollLeft=saved;
  }
  getCardSize(){return 3;}
  getGridOptions(){return {columns:12,rows:4,min_columns:6};}
}
class BomForecastCardEditor extends HTMLElement {
  setConfig(config){this._config={days:4,default_day:0,start_hour:7,end_hour:22,...config};this._render();}
  set hass(hass){this._hass=hass;this._render();}
  _render(){
    if(!this._config||!this._hass)return;
    if(!this._form){
      this._form=document.createElement("ha-form");
      this._form.schema=[
        {name:"entity",required:true,selector:{entity:{domain:"weather"}}},
        {name:"daily_entity",selector:{entity:{domain:"weather"}}},
        {name:"days",selector:{number:{min:1,max:8,step:1,mode:"box"}}},
        {name:"default_day",selector:{number:{min:0,max:7,step:1,mode:"box"}}},
        {name:"start_hour",selector:{number:{min:0,max:23,step:1,mode:"box"}}},
        {name:"end_hour",selector:{number:{min:0,max:23,step:1,mode:"box"}}},
        {name:"description_entities",selector:{entity:{domain:"sensor",multiple:true,reorder:true}}}
      ];
      const labels={entity:"Hourly weather entity",daily_entity:"Daily weather entity",days:"Days to show",default_day:"Initial day (0 = Today)",start_hour:"First hour (0–23)",end_hour:"Last hour (0–23)",description_entities:"Description sensors, ordered from Today"};
      this._form.computeLabel=field=>labels[field.name]||field.name;
      this._form.addEventListener("value-changed",event=>{
        this._config={...this._config,...event.detail.value};
        this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:this._config},bubbles:true,composed:true}));
      });
      this.append(this._form);
    }
    this._form.hass=this._hass;this._form.data=this._config;
  }
}
if(!customElements.get("bom-forecast-card-editor"))customElements.define("bom-forecast-card-editor",BomForecastCardEditor);
if(!customElements.get("bom-forecast-card")) customElements.define("bom-forecast-card",BomForecastCard);
window.customCards=window.customCards||[];
window.customCards.push({type:"bom-forecast-card",name:"BOM Forecast Card",description:"Compact daily weather with expandable hourly forecasts.",preview:true});


