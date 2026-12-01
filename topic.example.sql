-- Replace sample IDs with authorized Discord IDs. Keep disabled until reviewed.
INSERT INTO topics(id,guild_id,name,subject,include_json,exclude_json,channels_json,output_channel,enabled)
VALUES('example','111111111111111111','Technical intelligence','Technical discoveries, releases and troubleshooting','["New releases","Benchmarks","Bug fixes","Workarounds"]','["Casual chatter","Memes"]','["222222222222222222"]','333333333333333333',0);
-- Enable only after permissions/provider review:
-- UPDATE topics SET enabled=1 WHERE id='example';
