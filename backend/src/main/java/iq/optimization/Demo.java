package iq.optimization;

import java.util.*;
import org.springframework.stereotype.Component;
import static iq.optimization.Planner.*;

@Component
public class Demo implements Provider {
    // Synthetic trunk distances and two-way access spurs, in km.
    static final int[] trunk={0,250,14,69,95,157,184,232};
    static final int[] spur={0,0,4,7,3,2,6,5};
    static final List<Point> points=List.of(
        p(0,"Tirupati","Start",13.6288,79.4192,0),
        p(1,"Bengaluru","Finish",12.9716,77.5946,0),
        p(2,"Chandragiri Fort","Heritage",13.58,79.31,120),
        p(3,"Kaigal Falls","Nature",13.056,78.57,100),
        p(4,"Palamaner tea break","Food",13.20,78.75,150),
        p(5,"Mulbagal dosa stop","Food",13.16,78.39,180),
        p(6,"Antara Gange","Nature",13.138,78.10,100),
        p(7,"Bengaluru outskirts","Scenic",13.00,77.76,50));
    static Point p(int i,String name,String category,double lat,double lon,int allowance){
        return new Point("demo"+i,name,category,lat,lon,null,null,allowance);
    }
    public Network network(Request r){
        int start=points.stream().filter(p->p.name().equalsIgnoreCase(r.from().trim())).findFirst()
            .map(points::indexOf).orElseThrow(()->invalid("Use Tirupati or a demo stop as the start."));
        if(start==1||!r.to().trim().equalsIgnoreCase("Bengaluru"))throw invalid("The simulation ends in Bengaluru.");
        List<Point> nodes=new ArrayList<>(List.of(points.get(start),points.get(1)));
        for(int i=2;i<points.size();i++)if(!r.accessible()&&trunk[i]>trunk[start]&&!r.exclude().contains(points.get(i).id()))nodes.add(points.get(i));
        Leg[][] matrix=new Leg[nodes.size()][nodes.size()];
        for(int i=0;i<nodes.size();i++)for(int j=0;j<nodes.size();j++){
            int a=points.indexOf(nodes.get(i)),b=points.indexOf(nodes.get(j));
            double km=i==j?0:Math.abs(trunk[a]-trunk[b])+spur[a]+spur[b];
            matrix[i][j]=new Leg(km,km*1.2);
        }
        return new Network(nodes,matrix);
    }
    public Road route(Network net,List<Integer> path){
        double km=0;
        for(int i=1;i<path.size();i++)km+=net.matrix()[path.get(i-1)][path.get(i)].km();
        return new Road(new Leg(km,km*1.2),path.stream().map(i->net.nodes().get(i).xy()).toList());
    }
}
