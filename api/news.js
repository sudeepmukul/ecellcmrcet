import { XMLParser } from "fast-xml-parser";

const sources = [
  ["CNBC","https://www.cnbc.com/id/19854910/device/rss/rss.html","Global"],
  ["GeekWire","https://www.geekwire.com/feed/","Global"],
  ["Crunchbase News","https://news.crunchbase.com/feed/","Global"],
  ["The Guardian","https://www.theguardian.com/technology/rss","Global"],
  ["Inc42","https://inc42.com/buzz/feed/","India"],
  ["YourStory","https://yourstory.com/feed","India"],
  ["TechCrunch","https://techcrunch.com/tag/india/feed/","India"],
  ["TechCrunch","https://techcrunch.com/feed/","Global"],
  ["TechCrunch","https://techcrunch.com/category/startups/feed/","Global"],
  ["Ars Technica","https://feeds.arstechnica.com/arstechnica/technology-lab","Global"]
];
const parser = new XMLParser({parseTagValue:false,processEntities:false});
const skip = /\b(opinion|sponsored|partner content|deals|discount|review|giveaway|podcast|hand[s-]+on|coupon|guide|how to|why i|tips|disrupt|event calendar|roundup|explained|best of|what we learned|gift|webinar|and more)\b|^(why|how|what|inside|meet|my|i|the future of)\b|\?$/i;
const company = /\b(apple|google|alphabet|amazon|aws|meta|microsoft|openai|anthropic|nvidia|adobe|tesla|samsung|intel|amd|spacex|tiktok|oracle|qualcomm|tsmc|deepmind|gemini|chatgpt|whatsapp|jio|infosys|tcs|upi|flipkart|paytm|swiggy|zomato|razorpay|bharatpe|snapdeal|uber|spotify|netflix|xai|bytedance|softbank)\b/i;
const venture = /\b(startups?|raises?|raised|secures?|funding|series [a-h]|seed round|pre-seed|venture capital|invests?|investment|acqui\w+|buyout|ipo|unicorn|fundraise|valuation|fintech|venture fund|merger|backed|vcs?|nabs|founders?)\b/i;
const development = /\b(launch\w*|introduces?|raises?|raised|unveil\w*|rolls out|approv\w*|plans?|announc\w*|releas\w*|files?|acqui\w+|reports?|secures?|hits?|nabs|invest\w*|shut\w*|layoffs?|cuts?|joins?|resigns?|names|appoints?|builds?|opens?|backs?|partners?|faces?|sues?|sued|fines?|regulat\w+|bans?|loses?|breach|revenue|profit|losses|closes?|buys?|sold|takes?|wins?|expands?|adds?|merges?|reaches?|grows?|delays?|signs?|funding|ipo|stakes?|blocks?|warns?|halts?|exits?|beats?|updates?|drops?|ends?|brings?|moves?|gets?|sets?|picks?|orders?|to buy|to sell|to raise)\b/i;
const cache = new Map();
async function readFeed([publisher,url,region]){
  try{
    const response=await fetch(url,{signal:AbortSignal.timeout(6000),headers:{Accept:"application/rss+xml, application/xml"}});
    if(!response.ok)throw new Error();
    const xml=await response.text();
    const items=parser.parse(xml).rss.channel.item;
    const stories=[];
    for(const item of items){
      const title=String(item.title||"").replace(/&amp;/g,"&").replace(/&(?:apos|#39|#8217);/g,"’").replace(/&quot;/g,'"').replace(/&#8211;/g,"–").replace(/\s+/g," ").trim();
      const date=Date.parse(item.pubDate);
      if(!title||skip.test(title)||/\b(on why|should|cramer|stocks?|weekly|this week|interview|column|commentary)\b| \| /i.test(title)||!development.test(title)||!Number.isFinite(date)||date<Date.now()-14*86400000)continue;
      const tech=company.test(title);
      if(/\b(budget plan|index fund|shares hit|what it means)\b/i.test(title)||(!tech&&!venture.test(title)))continue;
      if(!URL.canParse(item.link))continue;
      const link=new URL(item.link);
      const host=new URL(url).hostname.replace(/^feeds\./,"");
      if(link.protocol!=="https:"||link.hostname.replace(/^www\./,"")!==host.replace(/^www\./,""))continue;
      const area=/\b(India|Indian|Bengaluru|Mumbai|Delhi|Hyderabad)\b/i.test(title)?"India":region;
      stories.push({publisher,region:area,title,date,url:link.origin+link.pathname,topic:tech?"Big Tech":"Startups"});
    }
    cache.set(url,stories);
  }catch{ /* A failed publisher can reuse its last successful response. */ }
  return cache.get(url)||[];
}
let expires=0,feed;
export default async function news(req,res){
  if(req.method!=="GET")return res.writeHead(405,{Allow:"GET"}).end();
  if(Date.now()>=expires){
    const stories=(await Promise.all(sources.map(readFeed))).flat().sort((a,b)=>b.date-a.date);
    const seen=new Set();
    feed=stories.filter(item=>{
      const key=item.title.toLowerCase().replace(/\W/g,"");
      if(seen.has(item.url)||seen.has(key))return false;
      seen.add(item.url);seen.add(key);
      return true;
    });
    expires=Date.now()+(feed.length?300000:30000);
  }
  res.writeHead(feed.length?200:503,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=60, s-maxage=300, stale-while-revalidate=600"});
  res.end(JSON.stringify(feed));
}
