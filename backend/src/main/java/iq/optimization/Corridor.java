package iq.optimization;

import java.util.*;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.dao.DataAccessException;
import iq.optimization.Planner.Point;

@Component
class Corridor {
    private final JdbcTemplate db;
    Corridor(JdbcTemplate db){this.db=db;}

    List<Point> approved(List<double[]> line,int meters,List<String> warnings){
        try{
            if(!Boolean.TRUE.equals(db.queryForObject("""
                select exists(select 1 from information_schema.columns
                where lower(table_name)='places' and lower(column_name)='location')
                """,Boolean.class)))return List.of();
            String wkt=line.stream().map(p->p[0]+" "+p[1]).collect(Collectors.joining(",","SRID=4326;LINESTRING(",")"));
            return db.query("""
                with path as (select ST_GeogFromText(?) as route)
                select id,name,lat,lon from places cross join path
                where status='APPROVED' and ST_DWithin(location,route,?)
                order by ST_Distance(location,route),id limit 20
                """,(rs,i)->new Point("gem-"+rs.getString("id"),rs.getString("name"),"Hidden gems",
                    rs.getDouble("lat"),rs.getDouble("lon"),null,null,0),wkt,meters);
        }catch(DataAccessException e){
            warnings.add("Community corridor search unavailable.");
            return List.of();
        }
    }
}
