create table users (
 id uuid primary key, email varchar(254) unique not null, hash varchar(100) not null,
 role varchar(15) default 'TRAVELLER' not null, created timestamp with time zone default current_timestamp
);
create table journeys (
 id uuid primary key, owner uuid not null references users on delete cascade,
 plan text not null, state varchar(12) not null default 'SAVED', revision int default 0 not null,
 history text not null, created timestamp with time zone default current_timestamp
);
create index journeys_owner on journeys(owner);
create table expenses (
 id uuid primary key, journey uuid not null references journeys on delete cascade,
 label varchar(100) not null, amount decimal(12,2) not null check(amount>0), created timestamp with time zone default current_timestamp
);
create index expenses_trip on expenses(journey);
create table places (
 id uuid primary key, author uuid references users on delete cascade, name varchar(100) not null,
 lat double precision not null, lon double precision not null, story varchar(1200) not null,
 status varchar(15) default 'PENDING' not null
);
create index places_status on places(status);
