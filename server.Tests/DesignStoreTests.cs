using System.Text.Json;
using System.Text.Json.Nodes;

namespace KioskDesigner.Server.Tests;

/// <summary>DesignStore on a temporary folder: deleting and its media, the size limit, and writes that never leave a half file.</summary>
public sealed class DesignStoreTests : IDisposable
{
    private readonly TempDir dir = new();
    private readonly DesignStore store;
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public DesignStoreTests() => store = new DesignStore(dir.Path);
    public void Dispose() => dir.Dispose();

    private string MediaJson(Guid id) => Path.Combine(dir.Path, "media", id.ToString("N") + ".json");
    private string DesignFile(Guid id) => Path.Combine(dir.Path, "designs", id.ToString("N") + ".json");

    private async Task<Guid> Upload(byte[]? bytes = null) =>
        (await store.UploadAsync(Bytes.FormFile(bytes ?? Bytes.Png(), "image/png", "a.png"), null, null, null)).MediaId;

    /// <summary>Makes a kept file look uploaded long ago.</summary>
    private void Age(Guid mediaId, TimeSpan age) => File.SetLastWriteTimeUtc(MediaJson(mediaId), DateTime.UtcNow - age);

    private static JsonObject DraftUsing(params Guid[] media) => new()
    {
        ["userScreens"] = new JsonObject { ["welcome"] = new JsonObject { ["media"] = new JsonArray(media.Select(m => (JsonNode)new JsonObject { ["mediaId"] = m.ToString() }).ToArray()) } },
    };

    // ── Deleting a design and its media ──

    [Fact]
    public async Task A_long_name_or_description_is_cut_without_splitting_an_emoji()
    {
        var name = new string('a', 119) + "😀";           // the emoji is units 120 and 121
        var description = new string('b', 999) + "😀";    // units 1000 and 1001
        var id = await store.CreateAsync(name, description, null, new JsonObject());
        var d = await store.GetAsync(id);
        Assert.Equal(new string('a', 119), d.Name);
        Assert.Equal(new string('b', 999), d.Description);
    }

    [Fact]
    public async Task Deleting_a_design_keeps_the_media_another_design_uses_and_drops_old_orphans()
    {
        Guid shared = await Upload(), onlyMine = await Upload(), oldOrphan = await Upload(), freshOrphan = await Upload();
        foreach (var m in new[] { shared, onlyMine, oldOrphan }) Age(m, TimeSpan.FromDays(2));
        var mine = await store.CreateAsync("Mine", null, "neutral", DraftUsing(shared, onlyMine));
        await store.CreateAsync("Other", null, "neutral", DraftUsing(shared));

        await store.DeleteAsync(mine);

        Assert.NotNull(await store.MediaInfoAsync(shared));       // another design uses it
        Assert.Null(await store.MediaInfoAsync(onlyMine));        // nobody uses it now, and it is old
        Assert.Null(await store.MediaInfoAsync(oldOrphan));       // nobody used it, and it is old
        Assert.NotNull(await store.MediaInfoAsync(freshOrphan));  // nobody uses it yet: an editing session may still save it
        Assert.False(File.Exists(store.MediaPath(onlyMine)));     // the bytes go with the details
    }

    [Fact]
    public async Task An_orphan_just_inside_the_grace_period_is_kept_and_one_just_past_it_is_dropped()
    {
        Guid inside = await Upload(), past = await Upload();
        Age(inside, DesignStore.MediaGracePeriod - TimeSpan.FromMinutes(5));
        Age(past, DesignStore.MediaGracePeriod + TimeSpan.FromMinutes(5));
        await store.DeleteAsync(await store.CreateAsync("Any", null, null, new JsonObject()));
        Assert.NotNull(await store.MediaInfoAsync(inside));
        Assert.Null(await store.MediaInfoAsync(past));
    }

    [Fact]
    public async Task An_unreadable_design_file_keeps_every_media_file_at_a_delete_and_is_logged()
    {
        var log = new ListLogger<DesignStore>();
        var logged = new DesignStore(dir.Path, logger: log);
        var picture = (await logged.UploadAsync(Bytes.FormFile(Bytes.Png(), "image/png", "a.png"), null, null, null)).MediaId;
        Age(picture, TimeSpan.FromDays(2));
        var broken = Guid.NewGuid();   // it may well use the picture: nobody can tell
        await File.WriteAllTextAsync(DesignFile(broken), "{not json", Ct);

        await logged.DeleteAsync(await logged.CreateAsync("A", null, null, new JsonObject()));

        Assert.NotNull(await logged.MediaInfoAsync(picture));
        Assert.True(File.Exists(logged.MediaPath(picture)));
        var warning = Assert.Single(log.Entries, e => e.Level == Microsoft.Extensions.Logging.LogLevel.Warning);
        Assert.Contains(broken.ToString("N"), warning.Message);

        File.Delete(DesignFile(broken));   // mended (or removed): the next delete prunes as before
        await logged.DeleteAsync(await logged.CreateAsync("B", null, null, new JsonObject()));
        Assert.Null(await logged.MediaInfoAsync(picture));
    }

    [Fact]
    public async Task An_orphan_a_kiosk_is_playing_does_not_fail_the_delete_is_logged_and_goes_at_the_next_delete()
    {
        Assert.SkipUnless(OperatingSystem.IsWindows(), "Only Windows refuses to delete a file that is open; elsewhere it is deleted at once.");
        var log = new ListLogger<DesignStore>();
        var logged = new DesignStore(dir.Path, logger: log);
        var playing = (await logged.UploadAsync(Bytes.FormFile(Bytes.Png(), "image/png", "a.png"), null, null, null)).MediaId;
        Age(playing, TimeSpan.FromDays(2));

        await using (File.OpenRead(logged.MediaPath(playing)))      // as /media/{id} holds it while it plays
        {
            await logged.DeleteAsync(await logged.CreateAsync("A", null, null, new JsonObject()));   // no exception
            Assert.NotNull(await logged.MediaInfoAsync(playing));    // kept, with its details, so it is found again
            var warning = Assert.Single(log.Entries, e => e.Level == Microsoft.Extensions.Logging.LogLevel.Warning);
            Assert.Contains(playing.ToString(), warning.Message);
        }

        await logged.DeleteAsync(await logged.CreateAsync("B", null, null, new JsonObject()));       // the kiosk has let go
        Assert.Null(await logged.MediaInfoAsync(playing));
        Assert.False(File.Exists(logged.MediaPath(playing)));
    }

    [Fact]
    public async Task One_orphan_in_use_does_not_stop_the_others_from_going()
    {
        Assert.SkipUnless(OperatingSystem.IsWindows(), "Only Windows refuses to delete a file that is open.");
        Guid playing = await Upload(), other = await Upload();
        Age(playing, TimeSpan.FromDays(2));
        Age(other, TimeSpan.FromDays(2));
        await using (File.OpenRead(store.MediaPath(playing)))
            await store.DeleteAsync(await store.CreateAsync("A", null, null, new JsonObject()));
        Assert.NotNull(await store.MediaInfoAsync(playing));
        Assert.Null(await store.MediaInfoAsync(other));
    }

    [Fact]
    public async Task Deleting_a_missing_design_is_a_404_and_touches_no_media()
    {
        var orphan = await Upload();
        Age(orphan, TimeSpan.FromDays(2));
        var e = await Assert.ThrowsAsync<StoreException>(() => store.DeleteAsync(Guid.NewGuid()));
        Assert.Equal(404, e.Status);
        Assert.NotNull(await store.MediaInfoAsync(orphan));
    }

    // ── The size limit ──

    [Fact]
    public async Task The_size_limit_takes_a_file_of_exactly_the_limit_and_refuses_one_byte_more()
    {
        var small = new DesignStore(dir.Path, maxMediaBytes: 1024 * 1024);
        await small.UploadAsync(Bytes.FormFile(Bytes.Png(1024 * 1024), "image/png", "a.png"), null, null, null);
        var e = await Assert.ThrowsAsync<StoreException>(() => small.UploadAsync(Bytes.FormFile(Bytes.Png(1024 * 1024 + 1), "image/png", "b.png"), null, null, null));
        Assert.Equal("The file is over 1 MB.", e.Message);
    }

    [Fact]
    public async Task The_size_limit_also_holds_for_media_inside_an_opened_design_file()
    {
        var small = new DesignStore(dir.Path, maxMediaBytes: 1024 * 1024);
        var id = Guid.NewGuid();
        var file = new JsonObject
        {
            ["format"] = "kiosk-design",
            ["name"] = "N",
            ["config"] = new JsonObject(),
            ["media"] = new JsonObject { [id.ToString()] = new JsonObject { ["data"] = $"data:image/png;base64,{Convert.ToBase64String(Bytes.Png(1024 * 1024 + 1))}" } },
        };
        var e = await Assert.ThrowsAsync<StoreException>(() => small.ImportAsync(file));
        Assert.Equal("The file is over 1 MB.", e.Message);
    }

    [Fact]
    public void The_default_limit_is_100_MB() => Assert.Equal(100L * 1024 * 1024, DesignStore.DefaultMaxMediaBytes);

    // ── Writes that never leave a half file ──

    [Fact]
    public async Task A_save_leaves_no_temporary_file_behind()
    {
        var id = await store.CreateAsync("A", null, null, new JsonObject());
        await store.SaveAsync(id, new JsonObject { ["x"] = 1 });
        await Upload();
        Assert.Empty(Directory.GetFiles(dir.Path, "*.tmp", SearchOption.AllDirectories));
    }

    [Fact]
    public async Task A_save_that_cannot_finish_leaves_the_previous_design_whole()
    {
        var id = await store.CreateAsync("A", null, null, new JsonObject { ["v"] = "old" });
        // Something in the way of the new file (as a full disk or a crash would be): the save fails part-way.
        Directory.CreateDirectory(DesignFile(id) + ".tmp");
        await Assert.ThrowsAnyAsync<Exception>(() => store.SaveAsync(id, new JsonObject { ["v"] = "new" }));
        Assert.Equal("old", (await store.GetAsync(id)).Draft["v"]!.GetValue<string>());
    }

    [Fact]
    public async Task A_temporary_file_left_by_a_crash_does_not_disturb_the_list()
    {
        var id = await store.CreateAsync("A", null, null, new JsonObject());
        await File.WriteAllTextAsync(DesignFile(id) + ".tmp", "{ half a fi", Ct);
        var rows = await store.RowsAsync();
        Assert.Equal([id], rows.Select(r => r.Id));
        Assert.Equal("A", (await store.GetAsync(id)).Name);
    }

    [Fact]
    public async Task A_broken_design_file_is_left_out_of_the_list_and_reads_as_missing()
    {
        var good = await store.CreateAsync("Good", null, null, new JsonObject());
        var broken = Guid.NewGuid();
        await File.WriteAllTextAsync(DesignFile(broken), "{not json", Ct);
        Assert.Equal([good], (await store.RowsAsync()).Select(r => r.Id));
        Assert.Equal(404, (await Assert.ThrowsAsync<StoreException>(() => store.GetAsync(broken))).Status);
    }

    [Fact]
    public async Task Many_saves_at_once_leave_one_whole_design()
    {
        var id = await store.CreateAsync("A", null, null, new JsonObject());
        await Task.WhenAll(Enumerable.Range(0, 20).Select(i => store.SaveAsync(id, new JsonObject { ["n"] = i, ["pad"] = new string('x', 20_000) })));
        using var doc = JsonDocument.Parse(await File.ReadAllTextAsync(DesignFile(id), Ct)); // a whole JSON file
        var n = (await store.GetAsync(id)).Draft["n"]!.GetValue<int>();
        Assert.InRange(n, 0, 19);
    }

    [Fact]
    public async Task Opening_a_design_file_again_while_its_picture_is_being_served_keeps_the_picture_and_succeeds()
    {
        var id = Guid.NewGuid();
        JsonObject FileWith(byte[] png) => new()
        {
            ["format"] = "kiosk-design",
            ["name"] = "N",
            ["config"] = new JsonObject(),
            ["media"] = new JsonObject { [id.ToString()] = new JsonObject { ["data"] = $"data:image/png;base64,{Convert.ToBase64String(png)}" } },
        };
        byte[] first = Bytes.Png(100), second = Bytes.Png(300);
        await store.ImportAsync(FileWith(first));

        await using (File.OpenRead(store.MediaPath(id)))       // a kiosk is downloading it, as /media/{id} does
            await store.ImportAsync(FileWith(second));        // the same file opened again: no replace, no error

        Assert.Equal(first, await File.ReadAllBytesAsync(store.MediaPath(id), Ct));
        Assert.Equal(2, (await store.RowsAsync()).Count);     // both designs were added
    }

    [Fact]
    public async Task A_reader_never_sees_a_half_written_design_while_it_is_saved()
    {
        var id = await store.CreateAsync("A", null, null, new JsonObject());
        var big = new string('x', 400_000);
        using var stop = new CancellationTokenSource();
        var missing = 0;
        var reader = Task.Run(async () =>
        {
            while (!stop.IsCancellationRequested)
                if ((await store.RowsAsync()).Count != 1) Interlocked.Increment(ref missing);
        }, Ct);
        for (var i = 0; i < 40; i++) await store.SaveAsync(id, new JsonObject { ["n"] = i, ["pad"] = big });
        stop.Cancel();
        await reader;
        Assert.Equal(0, missing);
    }

    // ── A delete and other requests at the same moment ──

    /// <summary>Long enough for a slow machine, short enough that a deadlock fails the test instead of hanging the run.</summary>
    private static readonly TimeSpan Wait = TimeSpan.FromSeconds(5);

    [Fact(Timeout = 15_000)]
    public async Task A_save_cannot_land_between_a_delete_listing_the_media_in_use_and_deleting_the_rest()
    {
        var ct = TestContext.Current.CancellationToken;   // here, so the Timeout can stop the test (xUnit1069)
        var old = await Upload();
        Age(old, TimeSpan.FromDays(2));                           // an orphan old enough to go
        var b = await store.CreateAsync("B", null, "neutral", new JsonObject());
        var doomed = await store.CreateAsync("Doomed", null, "neutral", new JsonObject());
        Task? save = null;
        var savedInside = false;
        store.AfterPruneScan = async () =>
        {
            // The delete has listed the media in use (old is not one of them). B is saved now, using old.
            save = store.SaveAsync(b, DraftUsing(old));
            savedInside = await Task.WhenAny(save, Task.Delay(500, ct)) == save;
        };

        await store.DeleteAsync(doomed).WaitAsync(Wait, ct);
        await save!.WaitAsync(Wait, ct);

        // Had the save landed in between, B would now point at a file the delete went on to remove.
        Assert.False(savedInside, "a save finished between the list of media in use and the deletes");
    }

    [Fact]
    public async Task Corrupt_media_details_count_as_missing()
    {
        var m = await Upload();
        var id = await store.CreateAsync("A", null, "neutral", DraftUsing(m));
        File.WriteAllText(MediaJson(m), "{ not json");

        Assert.Null(await store.MediaInfoAsync(m));
        var file = await store.FileAsync(id);                             // the design file leaves it out, as a missing one
        Assert.Null(file["media"]![m.ToString()]);
    }

    [Fact]
    public async Task A_design_file_whose_media_bytes_are_gone_is_a_404_not_a_crash()
    {
        var m = await Upload();
        var id = await store.CreateAsync("A", null, "neutral", DraftUsing(m));
        File.Delete(store.MediaPath(m));                          // the details stay, the bytes are gone

        var e = await Assert.ThrowsAsync<StoreException>(() => store.FileAsync(id));
        Assert.Equal(404, e.Status);
        Assert.Contains("missing", e.Message);
    }

    [Fact]
    public async Task When_one_media_file_is_missing_every_file_opened_before_it_is_closed_again()
    {
        Guid a = await Upload(), b = await Upload(), c = await Upload();
        var draft = DraftUsing(a, b, c);
        var id = await store.CreateAsync("A", null, "neutral", draft);
        var order = DesignStore.MediaIds(draft, []).ToList();    // the order FileAsync opens them in
        File.Delete(store.MediaPath(order[^1]));                  // the last one is missing

        await Assert.ThrowsAsync<StoreException>(() => store.FileAsync(id));

        // Nothing stays open: Windows refuses to delete a file that is open, so these would throw.
        foreach (var m in order.Take(2)) File.Delete(store.MediaPath(m));
        Assert.All(order, m => Assert.False(File.Exists(store.MediaPath(m))));
    }

    [Fact(Timeout = 15_000)]
    public async Task A_delete_while_a_design_file_is_read_neither_fails_nor_cuts_the_file()
    {
        var ct = TestContext.Current.CancellationToken;   // here, so the Timeout can stop the test (xUnit1069)
        var png = Bytes.Png(50_000);
        var m = await Upload(png);
        Age(m, TimeSpan.FromDays(2));
        var reading = await store.CreateAsync("Reading", null, "neutral", DraftUsing(m));
        store.BeforeFileRead = async () =>
        {
            // The file is open and the gate released: the design is deleted meanwhile, so its picture
            // is an old orphan the delete tries to remove.
            await store.DeleteAsync(reading).WaitAsync(Wait, ct);
        };

        var file = await store.FileAsync(reading).WaitAsync(Wait, ct);

        var data = file["media"]![m.ToString()]!["data"]!.GetValue<string>();
        Assert.Equal(png, Convert.FromBase64String(data[(data.IndexOf(',') + 1)..]));   // read whole
        if (OperatingSystem.IsWindows())
        {
            Assert.NotNull(await store.MediaInfoAsync(m));         // open while the delete ran: kept for the next one
            store.BeforeFileRead = null;
            await store.DeleteAsync(await store.CreateAsync("Next", null, null, new JsonObject())).WaitAsync(Wait, ct);
        }
        Assert.Null(await store.MediaInfoAsync(m));                // gone (at once elsewhere, at the next delete on Windows)
    }

    // ── A save, rename or duplicate reads and writes under one hold of the gate ──

    [Fact(Timeout = 15_000)]
    public async Task A_rename_cannot_put_back_the_draft_a_save_replaced_meanwhile()
    {
        var ct = TestContext.Current.CancellationToken;   // here, so the Timeout can stop the test (xUnit1069)
        var id = await store.CreateAsync("Old name", null, "neutral", new JsonObject { ["v"] = 1 });
        Task? save = null;
        var savedInside = false;
        store.AfterChangeRead = async () =>
        {
            store.AfterChangeRead = null;
            // The rename has read the design (draft v1). A save of draft v2 comes now.
            save = store.SaveAsync(id, new JsonObject { ["v"] = 2 });
            savedInside = await Task.WhenAny(save, Task.Delay(500, ct)) == save;
        };

        await store.RenameAsync(id, "New name", null).WaitAsync(Wait, ct);
        await save!.WaitAsync(Wait, ct);

        var d = await store.GetAsync(id);
        Assert.Equal("New name", d.Name);
        Assert.Equal(2, d.Draft["v"]!.GetValue<int>());                // had the save landed inside, the rename wrote v1 back
        Assert.False(savedInside, "a save finished between the rename's read and its write");
    }

    [Fact(Timeout = 15_000)]
    public async Task A_save_cannot_bring_back_a_design_deleted_meanwhile()
    {
        var ct = TestContext.Current.CancellationToken;   // here, so the Timeout can stop the test (xUnit1069)
        var id = await store.CreateAsync("A", null, "neutral", new JsonObject());
        Task? delete = null;
        var deletedInside = false;
        store.AfterChangeRead = async () =>
        {
            store.AfterChangeRead = null;
            delete = store.DeleteAsync(id);                              // the save has read the design
            deletedInside = await Task.WhenAny(delete, Task.Delay(500, ct)) == delete;
        };

        await store.SaveAsync(id, new JsonObject { ["v"] = 2 }).WaitAsync(Wait, ct);
        await delete!.WaitAsync(Wait, ct);

        Assert.False(File.Exists(DesignFile(id)), "the save wrote back a design deleted meanwhile");
        Assert.Equal(404, (await Assert.ThrowsAsync<StoreException>(() => store.GetAsync(id))).Status);
        Assert.False(deletedInside, "a delete finished between the save's read and its write");
    }

    [Fact(Timeout = 15_000)]
    public async Task A_delete_cannot_remove_the_media_of_a_copy_being_made()
    {
        var ct = TestContext.Current.CancellationToken;   // here, so the Timeout can stop the test (xUnit1069)
        var m = await Upload();
        Age(m, TimeSpan.FromDays(2));
        var source = await store.CreateAsync("Source", null, "neutral", DraftUsing(m));
        Task? delete = null;
        var deletedInside = false;
        store.AfterChangeRead = async () =>
        {
            store.AfterChangeRead = null;
            // The duplicate has read the source. Deleting it now would leave m used by nobody yet.
            delete = store.DeleteAsync(source);
            deletedInside = await Task.WhenAny(delete, Task.Delay(500, ct)) == delete;
        };

        var copy = await store.DuplicateAsync(source, "Copy").WaitAsync(Wait, ct);
        await delete!.WaitAsync(Wait, ct);

        Assert.False(File.Exists(DesignFile(source)));
        Assert.NotNull(await store.MediaInfoAsync(m));                  // the copy uses it, so the delete kept it
        Assert.True(File.Exists(store.MediaPath(m)));
        Assert.NotNull((await store.FileAsync(copy))["media"]![m.ToString()]);
        Assert.False(deletedInside, "a delete finished between the duplicate's read and its write");
    }

    [Fact]
    public async Task A_save_rename_or_duplicate_of_a_deleted_design_is_a_404_and_writes_nothing()
    {
        var id = await store.CreateAsync("A", null, "neutral", new JsonObject());
        await store.DeleteAsync(id);

        Assert.Equal(404, (await Assert.ThrowsAsync<StoreException>(() => store.SaveAsync(id, new JsonObject()))).Status);
        Assert.Equal(404, (await Assert.ThrowsAsync<StoreException>(() => store.RenameAsync(id, "B", null))).Status);
        Assert.Equal(404, (await Assert.ThrowsAsync<StoreException>(() => store.DuplicateAsync(id, "C"))).Status);
        Assert.Empty(Directory.EnumerateFiles(Path.Combine(dir.Path, "designs")));
    }
}
