create extension if not exists postgis;
alter table places add column location geography(Point,4326) generated always as
(ST_SetSRID(ST_MakePoint(lon,lat),4326)::geography) stored;
create index places_geo on places using gist(location);
