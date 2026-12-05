using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using static KioskDesigner.Server.Tests.Api;

namespace KioskDesigner.Server.Tests;

/// <summary>
/// Changes come only from the designer page on the server's own computer, under the
/// server's own host name, with the page's header. Kiosks read from anywhere.
/// Each refusal is paired with the same request allowed, so a 403 is known to come from the rule.
/// </summary>
public sealed class WriteRuleTests : IDisposable
{
    private readonly ServerFactory server = new();
    private readonly HttpClient client;

    public WriteRuleTests() => client = server.CreateClient();
    public void Dispose() => server.Dispose();

    [Fact]
    public async Task A_change_from_this_computer_is_allowed()
    {
        var r = await client.SendAsync(NewDesign(ip: "127.0.0.1"), Ct);
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
    }

    [Fact]
    public async Task A_change_from_another_computer_is_refused()
    {
        var r = await client.SendAsync(NewDesign(ip: "192.168.1.50"), Ct);
        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
        Assert.Equal("Designs can be changed only on the server's own computer.", await Error(r));
    }

    [Fact]
    public async Task A_change_without_the_page_header_is_refused()
    {
        var r = await client.SendAsync(NewDesign(scriptHeader: false), Ct);
        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
        Assert.Equal("Request refused.", await Error(r));
    }

    [Theory]
    [InlineData("evil.example")]
    [InlineData("evil.example:5100")]
    [InlineData("localhost.evil.example")]
    [InlineData("192.168.1.20:5100")]
    public async Task A_change_under_another_host_name_is_refused_even_from_this_computer(string host)
    {
        // DNS rebinding: another site's name pointed at 127.0.0.1 passes the address and header checks.
        var r = await client.SendAsync(NewDesign(host: host, ip: "127.0.0.1"), Ct);
        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
        Assert.Equal("Request refused: unexpected host.", await Error(r));
    }

    [Theory]
    [InlineData("localhost")]
    [InlineData("localhost:5100")]
    [InlineData("LOCALHOST:5100")]
    [InlineData("127.0.0.1:5100")]
    [InlineData("[::1]:5100")]
    public async Task A_change_under_the_servers_own_names_is_allowed(string host)
    {
        var r = await client.SendAsync(NewDesign(host: host), Ct);
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
    }

    [Fact]
    public async Task Every_kind_of_change_is_checked_not_only_creating()
    {
        var id = await CreateDesign(client);
        var foreign = new[]
        {
            Request(HttpMethod.Put, $"/api/designs/{id}", JsonContent.Create(new { draft = new { } }), host: "evil.example"),
            Request(HttpMethod.Post, $"/api/designs/{id}/rename", JsonContent.Create(new { name = "X" }), host: "evil.example"),
            Request(HttpMethod.Post, $"/api/designs/{id}/duplicate", JsonContent.Create(new { name = "X" }), host: "evil.example"),
            Request(HttpMethod.Delete, $"/api/designs/{id}", host: "evil.example"),
            Request(HttpMethod.Post, "/api/designs/file", JsonContent.Create(new { format = "kiosk-design", config = new { } }), host: "evil.example"),
            Retarget(Upload(Bytes.Png(), "image/png", "a.png"), "evil.example"),
        };
        foreach (var req in foreign)
            Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(req, Ct)).StatusCode);
        // Nothing changed.
        var d = await client.GetFromJsonAsync<JsonObject>($"/api/designs/{id}", Ct);
        Assert.Equal("Lunch", d!["name"]!.GetValue<string>());
    }

    [Fact]
    public async Task Reads_are_allowed_from_anywhere_under_any_name()
    {
        var id = await CreateDesign(client);
        var upload = await client.SendAsync(Upload(Bytes.Png(), "image/png", "logo.png"), Ct);
        var mediaId = (await upload.Content.ReadFromJsonAsync<JsonObject>(Ct))!["mediaId"]!.GetValue<Guid>();

        foreach (var path in new[] { "/api/designs", $"/api/designs/{id}", $"/api/designs/{id}/file", $"/api/media/{mediaId}", $"/media/{mediaId}" })
        {
            var r = await client.SendAsync(Request(HttpMethod.Get, path, host: "192.168.1.20:5100", ip: "192.168.1.77", scriptHeader: false), Ct);
            Assert.True(r.StatusCode == HttpStatusCode.OK, $"{path}: {r.StatusCode}");
        }
    }

    [Fact]
    public async Task Every_response_forbids_framing_and_sniffing_refusals_and_pages_included()
    {
        var responses = new[]
        {
            await client.SendAsync(Request(HttpMethod.Get, "/api/designs"), Ct),
            await client.SendAsync(Request(HttpMethod.Get, "/designs/anything"), Ct), // the page (index.html fallback)
            await client.SendAsync(NewDesign(ip: "192.168.1.50"), Ct),                 // refused: another computer
            await client.SendAsync(NewDesign(host: "evil.example"), Ct),               // refused: another host name
        };
        foreach (var r in responses)
        {
            Assert.Equal("DENY", r.Headers.GetValues("X-Frame-Options").Single());
            Assert.Equal("frame-ancestors 'none'", r.Headers.GetValues("Content-Security-Policy").Single());
            Assert.Equal("nosniff", r.Headers.GetValues("X-Content-Type-Options").Single());
        }
    }

    [Fact]
    public async Task A_settings_call_over_4_MB_is_refused_but_a_design_file_of_that_size_is_not()
    {
        var big = new string('a', 5 * 1024 * 1024);
        var save = await client.SendAsync(Request(HttpMethod.Post, "/api/designs",
            JsonContent.Create(new { name = "Big", basePreset = "neutral", draft = new { note = big } })), Ct);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, save.StatusCode);
        Assert.Equal("The request was too large or not readable.", await Error(save));
        // The same size as a design file (which carries media) reaches the store, which judges its content.
        var import = await client.SendAsync(Request(HttpMethod.Post, "/api/designs/file",
            JsonContent.Create(new { format = "kiosk-design", note = big })), Ct);
        Assert.NotEqual(HttpStatusCode.RequestEntityTooLarge, import.StatusCode);
    }

    private static HttpRequestMessage Retarget(HttpRequestMessage r, string host)
    {
        r.RequestUri = new Uri($"http://{host}{r.RequestUri!.PathAndQuery}");
        return r;
    }
}

/// <summary>With remote edits on, changes from the network are allowed only under the names in Designer:EditHosts.</summary>
public sealed class RemoteEditsTests
{
    [Fact]
    public async Task A_change_from_the_network_under_a_listed_name_is_allowed()
    {
        using var server = new ServerFactory { AllowRemoteEdits = true, EditHosts = "192.168.1.20; kiosk-server" };
        var client = server.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(NewDesign(host: "192.168.1.20:5100", ip: "192.168.1.50"), Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(NewDesign(host: "Kiosk-Server:5100", ip: "192.168.1.50"), Ct)).StatusCode);
    }

    [Fact]
    public async Task A_change_under_a_name_not_listed_is_refused()
    {
        using var server = new ServerFactory { AllowRemoteEdits = true, EditHosts = "192.168.1.20" };
        var r = await server.CreateClient().SendAsync(NewDesign(host: "evil.example", ip: "192.168.1.50"), Ct);
        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
        Assert.Equal("Request refused: unexpected host.", await Error(r));
    }

    [Fact]
    public async Task Remote_edits_without_a_list_still_allow_only_this_computers_names()
    {
        using var server = new ServerFactory { AllowRemoteEdits = true };
        var client = server.CreateClient();
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(NewDesign(host: "192.168.1.20:5100", ip: "192.168.1.50"), Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(NewDesign(host: "localhost:5100", ip: "192.168.1.50"), Ct)).StatusCode);
    }

    [Fact]
    public async Task The_list_is_ignored_while_remote_edits_are_off()
    {
        using var server = new ServerFactory { AllowRemoteEdits = false, EditHosts = "192.168.1.20" };
        var r = await server.CreateClient().SendAsync(NewDesign(host: "192.168.1.20:5100", ip: "127.0.0.1"), Ct);
        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
    }
}
