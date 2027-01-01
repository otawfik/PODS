# When someone asks for an intimate image to be removed

The public page is https://podsapp.app/remove-photo. Requests arrive at support@podsapp.app with the subject "Remove an intimate image". US law (the TAKE IT DOWN Act) gives us **48 hours from a complete request**. Omar and Christian both need to see that inbox.

Written from the [FTC's guidance](https://www.ftc.gov/business-guidance/resources/complying-take-it-down-act) and the [law](https://www.congress.gov/119/plaws/publ12/PLAW-119publ12.htm), not by a lawyer.

## 1. Reply at once

Give it a number (`R-2027-001`, then `002`) and say we're on it. A complete request has four things: where the image is, a good-faith statement that there was no consent, a way to reach them, and a typed name. If one is missing, ask for it, but **remove the image first if you can already find it**. Never ask them to send the image.

## 2. If the person looks under 18, stop

Don't download, screenshot or forward the image to anyone, including each other. Hide it (step 3, but leave any report open so the file is kept), then report it to NCMEC straight away at https://report.cybertip.org and ask them what to do next.

## 3. Take it down (Supabase SQL editor)

```sql
-- Profile photo
update public.profiles set profile_photo = null where id = '<profile id>';
-- Pod banner
update public.pods set banner_photo = null where id = '<pod id>';
-- Message (a GIF or a link)
delete from public.messages where id = '<message id>';
```

Find identical copies **before** clearing the photo, using its path:

```sql
select o.bucket_id, o.name
  from storage.objects o
 where o.bucket_id in ('avatars', 'banners')
   and o.metadata ->> 'eTag' =
       (select metadata ->> 'eTag' from storage.objects where name = '<path>' limit 1);
```

The file itself is deleted a little later by the `photos` function. **A photo in an open report is kept until that report is closed**, and its web address keeps working until then. So close the report:

```sql
update public.reports set status = 'resolved' where target_id = '<profile or pod id>' and status in ('open', 'reviewing');
```

Then open the photo's old web address in a private window. It should be gone. If not, check `select * from public.photo_removals;`.

## 4. Finish

- Email them: what was removed and when, or why it wasn't. Point them to StopNCII.org (18 and older) or https://takeitdown.ncmec.org (under 18).
- Ban or warn the person who posted it. Don't tell them who asked.
- Write down the number, when it came in, when it was removed, and what was done. No image, no description.
