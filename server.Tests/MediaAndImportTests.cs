using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;
using static KioskDesigner.Server.Tests.Api;

namespace KioskDesigner.Server.Tests;

/// <summary>Uploads: only the picture and video types the kiosk plays, checked by their first bytes.</summary>
public sealed class MediaTests : IDisposable
{
    private readonly ServerFactory server = new();
    private readonly HttpClient client;

    public MediaTests() => client = server.CreateClient();
    public void Dispose() => server.Dispose();

    [Fact]
    public void The_allowed_types_are_the_list_shared_with_the_designer()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "test-fixtures", "media-types.json"))) dir = dir.Parent!;
        var shared = JsonNode.Parse(File.ReadAllText(Path.Combine(dir.FullName, "test-fixtures", "media-types.json")))!["types"]!.AsArray()
            .Select(t => (t!["type"]!.GetValue<string>(), t["kind"]!.GetValue<string>()));
        Assert.Equal(shared.Order(), MediaTypes.All.Order());
    }

    [Fact]
    public async Task A_picture_is_kept_with_the_size_the_designer_measured_and_comes_back_byte_for_byte()
    {
        var png = Bytes.Png(200);
        var r = await client.SendAsync(Upload(png, "image/png", "logo.png", 512, 256), Ct);
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var m = (await r.Content.ReadFromJsonAsync<JsonObject>(Ct))!;
        Assert.Equal("image", m["kind"]!.GetValue<string>());
        Assert.Equal(512, m["width"]!.GetValue<int>());
        Assert.Equal(256, m["height"]!.GetValue<int>());
        Assert.Equal("logo.png", m["fileName"]!.GetValue<string>());
        Assert.Equal(png, await client.GetByteArrayAsync($"/media/{m["mediaId"]}", Ct));
    }

    [Fact]
    public async Task A_file_gone_since_its_details_were_kept_is_a_404_not_a_500()
    {
        var r = await client.SendAsync(Upload(Bytes.Png(), "image/png", "logo.png"), Ct);
        var id = (await r.Content.ReadFromJsonAsync<JsonObject>(Ct))!["mediaId"]!.GetValue<Guid>();
        File.Delete(Path.Combine(server.DataPath, "media", id.ToString("N"))); // the details file stays
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/media/{id}", Ct)).StatusCode);
    }

    [Fact]
    public async Task A_picture_can_be_read_in_ranges()
    {
        var png = Bytes.Png(200);
        var r = await client.SendAsync(Upload(png, "image/png", "logo.png"), Ct);
        var id = (await r.Content.ReadFromJsonAsync<JsonObject>(Ct))!["mediaId"]!.GetValue<Guid>();
        var req = new HttpRequestMessage(HttpMethod.Get, $"/media/{id}");
        req.Headers.Range = new System.Net.Http.Headers.RangeHeaderValue(0, 9);
        var part = await client.SendAsync(req, Ct);
        Assert.Equal(HttpStatusCode.PartialContent, part.StatusCode);
        Assert.Equal(png[..10], await part.Content.ReadAsByteArrayAsync(Ct));
    }

    [Fact]
    public async Task A_video_is_known_as_a_video()
    {
        var r = await client.SendAsync(Upload(Bytes.Mp4(), "video/mp4", "welcome.mp4"), Ct);
        Assert.Equal("video", (await r.Content.ReadFromJsonAsync<JsonObject>(Ct))!["kind"]!.GetValue<string>());
    }

    [Fact]
    public async Task A_file_that_is_not_what_its_type_says_is_refused()
    {
        var r = await client.SendAsync(Upload(Bytes.Jpeg(), "image/png", "fake.png"), Ct);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("The file is not what its type says.", await Error(r));
    }

    [Fact]
    public async Task A_type_the_kiosk_does_not_play_is_refused()
    {
        var r = await client.SendAsync(Upload(Encoding.UTF8.GetBytes("<svg xmlns='http://www.w3.org/2000/svg'/>"), "image/svg+xml", "logo.svg"), Ct);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.StartsWith("Choose a PNG, JPEG, WebP or GIF picture", await Error(r));
    }

    [Fact]
    public async Task A_picture_whose_details_are_corrupt_is_a_404_not_a_500()
    {
        var up = await client.SendAsync(Upload(Bytes.Png(), "image/png", "logo.png"), Ct);
        var mediaId = Guid.Parse((await up.Content.ReadFromJsonAsync<JsonObject>(Ct))!["mediaId"]!.GetValue<string>());
        File.WriteAllText(Path.Combine(server.DataPath, "media", mediaId.ToString("N") + ".json"), "{ not json");

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/media/{mediaId}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/media/{mediaId}", Ct)).StatusCode);
    }

    [Fact]
    public async Task A_design_file_whose_picture_bytes_are_gone_is_a_404_with_a_clear_message()
    {
        var up = await client.SendAsync(Upload(Bytes.Png(), "image/png", "logo.png"), Ct);
        var mediaId = (await up.Content.ReadFromJsonAsync<JsonObject>(Ct))!["mediaId"]!.GetValue<string>();
        var draft = new JsonObject { ["branding"] = new JsonObject { ["logo"] = new JsonObject { ["mediaId"] = mediaId } } };
        var id = await CreateDesign(client, draft: draft);
        File.Delete(Path.Combine(server.DataPath, "media", Guid.Parse(mediaId).ToString("N")));   // the bytes, not the details

        var r = await client.GetAsync($"/api/designs/{id}/file", Ct);

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        Assert.StartsWith("A picture or video in this design is missing", await Error(r));
    }

    [Fact]
    public async Task A_missing_file_is_a_clear_refusal()
    {
        var r = await client.SendAsync(Request(HttpMethod.Post, "/api/media", new MultipartFormDataContent { { new StringContent("1"), "width" } }), Ct);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("No file was sent.", await Error(r));
    }
}

/// <summary>Opening a downloaded design file: the design and its media come back; a wrong file is a 400, never a 500.</summary>
public sealed class ImportTests : IDisposable
{
    private static readonly Guid LogoId = Guid.Parse("53599ff7-a929-4ec4-9fa5-49834d0a2303");
    private readonly ServerFactory server = new();
    private readonly HttpClient client;

    public ImportTests() => client = server.CreateClient();
    public void Dispose() => server.Dispose();

    private Task<HttpResponseMessage> Import(string json) =>
        client.SendAsync(Request(HttpMethod.Post, "/api/designs/file", new StringContent(json, Encoding.UTF8, "application/json")), Ct);

    private static string DataUrl(string type, byte[] bytes) => $"data:{type};base64,{Convert.ToBase64String(bytes)}";

    /// <summary>A design file whose one media entry (under LogoId) is the given object.</summary>
    private static string FileWithMedia(JsonObject entry) => new JsonObject
    {
        ["format"] = "kiosk-design",
        ["name"] = "N",
        ["config"] = new JsonObject(),
        ["media"] = new JsonObject { [LogoId.ToString()] = entry },
    }.ToJsonString();

    [Fact]
    public async Task A_design_file_comes_back_with_its_picture_under_the_same_id()
    {
        var png = Bytes.Png(120);
        var file = new JsonObject
        {
            ["format"] = "kiosk-design",
            ["version"] = 1,
            ["name"] = "Opened",
            ["description"] = "from a file",
            ["basePreset"] = "cafe",
            ["config"] = new JsonObject { ["branding"] = new JsonObject { ["logo"] = new JsonObject { ["mediaId"] = LogoId.ToString() } } },
            ["media"] = new JsonObject { [LogoId.ToString()] = new JsonObject { ["fileName"] = "logo.png", ["contentType"] = "image/png", ["data"] = DataUrl("image/png", png) } },
        };
        var r = await Import(file.ToJsonString());
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var id = (await r.Content.ReadFromJsonAsync<JsonObject>(Ct))!["id"]!.GetValue<Guid>();

        var d = (await client.GetFromJsonAsync<JsonObject>($"/api/designs/{id}", Ct))!;
        Assert.Equal("Opened", d["name"]!.GetValue<string>());
        Assert.Equal("cafe", d["basePreset"]!.GetValue<string>());
        Assert.Equal(LogoId.ToString(), d["draft"]!["branding"]!["logo"]!["mediaId"]!.GetValue<string>());
        Assert.Equal(png, await client.GetByteArrayAsync($"/media/{LogoId}", Ct));
        Assert.Equal("logo.png", (await client.GetFromJsonAsync<JsonObject>($"/api/media/{LogoId}", Ct))!["fileName"]!.GetValue<string>());
    }

    [Fact]
    public async Task A_downloaded_design_file_is_named_after_the_design_without_characters_a_file_name_cannot_hold()
    {
        var id = await CreateDesign(client, "Lunch: a/b \\ c*?<>|\"x\"");
        var r = await client.GetAsync($"/api/designs/{id}/file", Ct);
        Assert.Equal("Lunch  a b   c      x.kiosk-design.json", r.Content.Headers.ContentDisposition!.FileName!.Trim('"'));
    }

    [Theory]
    [InlineData("مطعم الزاوية")]
    [InlineData("مطعم الزاوية للمأكولات الشعبية والمشويات والحلويات العربية الطازجة كل يوم")]
    [InlineData("Café crème ☕")]
    public async Task A_name_in_any_language_downloads_under_its_own_name(string name)
    {
        var id = await CreateDesign(client, name);
        var r = await client.GetAsync($"/api/designs/{id}/file", Ct);
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var raw = string.Join(" ", r.Content.Headers.GetValues("Content-Disposition"));
        Assert.DoesNotContain('\n', raw);
        Assert.DoesNotContain('\r', raw);
        var header = r.Content.Headers.ContentDisposition!;
        Assert.Equal("attachment", header.DispositionType);
        // What a browser saves it as: filename* (RFC 6266) when given, else filename.
        Assert.Equal($"{name}.kiosk-design.json", header.FileNameStar ?? header.FileName!.Trim('"'));
    }

    [Theory]
    [InlineData("""{"format":1,"config":{}}""", "This file is not a kiosk design.")]
    [InlineData("""{"format":["kiosk-design"],"config":{}}""", "This file is not a kiosk design.")]
    [InlineData("""{"format":"other","config":{}}""", "This file is not a kiosk design.")]
    [InlineData("""{"format":"kiosk-design"}""", "This file is not a kiosk design.")]
    [InlineData("""{"format":"kiosk-design","config":[]}""", "This file is not a kiosk design.")]
    [InlineData("""{"format":"kiosk-design","config":{},"name":{}}""", "The name is required.")]
    [InlineData("""{"format":"kiosk-design","config":{},"name":7}""", "The name is required.")]
    public async Task A_wrongly_typed_file_is_a_400_with_a_clear_message(string json, string message)
    {
        var r = await Import(json);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal(message, await Error(r));
    }

    [Fact]
    public async Task A_file_that_is_not_a_json_object_is_a_400()
    {
        Assert.Equal(HttpStatusCode.BadRequest, (await Import("[1,2]")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Import("not json")).StatusCode);
    }

    [Fact]
    public async Task Wrongly_typed_optional_fields_fall_back_as_for_a_new_design()
    {
        var r = await Import("""{"format":"kiosk-design","config":{},"name":"N","description":5,"basePreset":{}}""");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var id = (await r.Content.ReadFromJsonAsync<JsonObject>(Ct))!["id"]!.GetValue<Guid>();
        var d = (await client.GetFromJsonAsync<JsonObject>($"/api/designs/{id}", Ct))!;
        Assert.Null(d["description"]);
        Assert.Equal("neutral", d["basePreset"]!.GetValue<string>());
    }

    [Fact]
    public async Task A_media_entry_that_is_not_a_data_address_is_skipped_and_the_design_still_opens()
    {
        var r = await Import(FileWithMedia(new JsonObject { ["data"] = 12, ["fileName"] = new JsonObject() }));
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/media/{LogoId}", Ct)).StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public async Task A_file_without_a_name_leaves_none_of_its_media_behind(string? name)
    {
        var picture = Guid.NewGuid();
        var file = new JsonObject
        {
            ["format"] = "kiosk-design",
            ["name"] = name,
            ["config"] = new JsonObject(),
            ["media"] = new JsonObject { [picture.ToString()] = new JsonObject { ["data"] = DataUrl("image/png", Bytes.Png()) } },
        }.ToJsonString();
        var r = await Import(file);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("The name is required.", await Error(r));
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/media/{picture}", Ct)).StatusCode);
        Assert.Empty(Directory.Exists(Path.Combine(server.DataPath, "media")) ? Directory.GetFiles(Path.Combine(server.DataPath, "media")) : []);
    }

    [Fact]
    public async Task A_refused_file_leaves_none_of_its_media_behind()
    {
        var good = Guid.NewGuid();
        var file = new JsonObject
        {
            ["format"] = "kiosk-design",
            ["name"] = "N",
            ["config"] = new JsonObject(),
            ["media"] = new JsonObject
            {
                [good.ToString()] = new JsonObject { ["data"] = DataUrl("image/png", Bytes.Png()) },
                [LogoId.ToString()] = new JsonObject { ["data"] = DataUrl("image/svg+xml", Encoding.UTF8.GetBytes("<svg/>")) },
            },
        }.ToJsonString();
        var r = await Import(file);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/media/{good}", Ct)).StatusCode);
        Assert.Empty(Directory.Exists(Path.Combine(server.DataPath, "media")) ? Directory.GetFiles(Path.Combine(server.DataPath, "media")) : []);
    }

    [Fact]
    public async Task A_picture_inside_the_file_that_is_not_what_its_type_says_refuses_the_file()
    {
        var r = await Import(FileWithMedia(new JsonObject { ["data"] = DataUrl("image/png", Bytes.Jpeg()) }));
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("The file is not what its type says.", await Error(r));
    }
}
