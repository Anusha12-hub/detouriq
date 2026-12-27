# Journey search

A provider returns a directed matrix with origin and destination at indexes 0 and 1. The demo uses a synthetic trunk road, spur lengths and 50 km/h. Map lines in this mode illustrate stop order only.

Live discovery divides the OSRM geometry into one to four sections, based on 300 km per section and split by vertex count. Each section gets up to 61 vertices for Overpass. Named nodes are capped at 350 per query. Approved community places are filtered using PostGIS ST_DWithin and ST_Distance when available. A second point-to-segment check uses full geometry. Deduplication uses normalized name and rounded coordinates. The shortlist is capped at eight, so winding roads, large polygons, long trips and dense areas may be underrepresented. Queries can return partial results and the UI shows provider notices.

OSRM requests use longitude before latitude and a 1 km snap radius. Geometry and waypoint checks reject distant snaps. Failed stop verification does not convert a road trip to simulation. Selection locks constrain membership rather than position. Replanning carries forward unprocessed locked IDs.

For each candidate, calculate origin → stop → destination. Interest contributes 30 points, remaining fraction of the time allowance contributes 25 and unmeasured factors contribute a neutral 22.5. Round once. Missing accessibility fails a strict wheelchair request. Opening hours are displayed as raw tags and do not enforce a visit window.

Enumerate all ordered subsets up to five stops. For n candidates and limit k the work is O(k × sum of n!/(n-i)! for i from 0 to k). At eight candidates and five stops there are 8,801 prefixes including the empty one. Each evaluation sums adjacent matrix edges and adds visit time. Check extra minutes, extra distance, deadline and estimated rupees. The estimate includes ₹8 per extra km plus synthetic allowances in demo mode. Live ticket prices, tolls and meals are excluded.

Balanced utility subtracts 0.45 per minute and 0.02 per rupee from score sum. Experience uses a small time penalty. Cheapest considers nonempty trips. First traversal wins equal utilities. Winners are routed again with all waypoints. Infeasible winners are dropped. Final verification can discard an option without finding the second-best solution. The direct route remains available if feasible.

Replanning starts at the last reported visit, excludes processed stops and recalculates from the current clock. It uses delay and expenses reported by the user. Remaining limits are approximate and repeated replans may compound reductions. There is no GPS tracking.
