create table public_shares (
 token uuid primary key, owner uuid not null references users on delete cascade,
 snapshot text not null, created timestamp with time zone default current_timestamp
);
create index shares_owner on public_shares(owner);
create table favourites (
 owner uuid not null references users on delete cascade, place varchar(64) not null,
 name text not null, primary key(owner,place)
);
