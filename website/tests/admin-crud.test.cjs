// Offline contract checks: all modules, network transport and router hooks are injected.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const ts=require("../node_modules/typescript");

function source(file, dependencies={}, globals={}, suffix=""){
 const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,"../src",file),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 vm.runInNewContext(code+suffix,{module,exports:module.exports,URLSearchParams,...globals,require(name){if(!(name in dependencies))throw Error(`Unexpected dependency ${name}`);return dependencies[name];}});
 return module.exports;
}

test("request keys work on local HTTP without randomUUID",()=>{
 let next=0;
 const api=source("api/request-key.ts",{}, {crypto:{getRandomValues(bytes){bytes.forEach((_,i)=>{bytes[i]=next+i;});next++;return bytes;}}});
 const first=api.createRequestKey(),second=api.createRequestKey();
 assert.match(first,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
 assert.notEqual(first,second);
});

test("staff proxy permits real CRUD and appearance controls but rejects restore cloning and payment deletion",()=>{
 const api=source("app/api/staff/[...path]/route.ts",{"next/headers":{},"@/api/backend":{},"@/api/responses":{}},{},"\nmodule.exports.policy={readable,creatable,editable};");
 const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
 for(const suffix of ["publish","activate"])assert.ok(api.policy.creatable.test(`/admin/appearance/${id}/${suffix}`));
 assert.ok(api.policy.creatable.test("/admin/appearance/reset"));
 assert.ok(api.policy.creatable.test(`/admin/notifications/${id}/cancel`));
 assert.ok(api.policy.readable.test("/admin/appearance/current"));
 assert.ok(api.policy.readable.test(`/admin/boarding-locations/${id}`));
 for(const resource of ["reports","users","boarding-locations","routes","terminals","transfer-links"])assert.ok(api.policy.editable.test(`/admin/${resource}/${id}`));
 assert.equal(api.policy.creatable.test(`/admin/appearance/${id}/restore`),false);
 assert.equal(api.policy.editable.test(`/billing/admin/subscriptions/${id}`),false);
});

test("page reconciliation skips placeholder data and moves off an empty last page",()=>{
 const calls=[];
 const api=source("app/(staff)/admin/_hooks/use-valid-table-page.ts",{react:{useEffect(fn){fn();}}});
 api.useValidTablePage(3,undefined,value=>calls.push(value));
 assert.equal(calls.length,0);
 api.useValidTablePage(3,2,value=>calls.push(value));
 assert.equal(calls[0].page,2);
});

test("admin writes forward the stable request key and await affected list refreshes",async()=>{
 let resolve;
 const waiting=new Promise(done=>{resolve=done;});
 const requests=[],keys=[];
 let refreshed=0;
 const hooks=source("app/(staff)/admin/manage/[section]/_hooks/use-management.ts",{
  "@tanstack/react-query":{keepPreviousData:{},useQuery:()=>({}),useMutation:options=>options,useQueryClient:()=>({invalidateQueries({queryKey}){keys.push(queryKey);return waiting;}})},
  "next/navigation":{useRouter:()=>({refresh(){}})},
  "@/api/client":{ApiError:class extends Error{},request:async(...args)=>{requests.push(args);return {id:"offline"};}},
  "@/app/_components/site-provider":{useRefreshSiteContent:()=>()=>{refreshed++;}},
 });
 const {mutate}=hooks.useManagement("/admin/appearance",null,"",false);
 const operation={path:"/admin/appearance",method:"POST",requestKey:"offline-request-key",body:{label:"One preset"}};
 await mutate.mutationFn(operation);
 assert.equal(requests[0][1].headers["Idempotency-Key"],operation.requestKey);
 assert.equal(JSON.parse(requests[0][1].body).label,"One preset");
 let completed=false;
 const finished=mutate.onSuccess({},operation).then(()=>{completed=true;});
 await Promise.resolve();assert.equal(completed,false);
 assert.ok(keys.some(key=>key[0]==="management"));
 resolve();await finished;assert.equal(refreshed,1);
});
