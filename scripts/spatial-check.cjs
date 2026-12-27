const {PGlite}=require('../.tools/node_modules/@electric-sql/pglite')
const {postgis}=require('../.tools/node_modules/@electric-sql/pglite-postgis')
const {readFileSync}=require('node:fs')
async function check(){
 const pg=new PGlite({extensions:{postgis}})
 try{
 for(const f of ['common/V1__core.sql','postgresql/V2__geo.sql','common/V3__budget.sql']){
 await pg.exec(readFileSync('backend/src/main/resources/db/'+f,'utf8'))
 console.log('Applied',f)
 }
 await pg.exec("insert into places(id,name,lat,lon,story) values(gen_random_uuid(),'QA',13.1,78.2,'Spatial verification')")
 const {rows}=await pg.query("select postgis_version(),st_dwithin(location,st_point(78.2,13.1,4326)::geography,10) as nearby,st_distance(location,st_point(78.2,13.1,4326)::geography) as meters from places")
 console.log(rows)
 if(!rows[0].nearby||rows[0].meters!==0)throw Error('Invalid geography')
 }finally{await pg.close()}
}
check().catch(e=>{console.error(e.message);process.exitCode=1})
