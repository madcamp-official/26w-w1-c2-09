using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

public static class MochiChaseBuild
{
    [MenuItem("Mochi Chase/Build for Sseudam Web")]
    public static void BuildWeb()
    {
        var project = Path.GetFullPath(Path.Combine(Application.dataPath, ".."));
        var output = Path.GetFullPath(Path.Combine(project, "../../public/mochi-chase"));
        var staging = Path.GetFullPath(Path.Combine(project, "../../.mochi-chase-build-" + Guid.NewGuid().ToString("N")));
        var temporary = Path.Combine(staging, "mochi-chase");
        Directory.CreateDirectory(staging);
        try
        {
            PlayerSettings.WebGL.template = "PROJECT:MochiChase";
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Brotli;
            PlayerSettings.WebGL.decompressionFallback = true;
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { "Assets/LivingRoom.unity", "Assets/Skytrail/Skytrail.unity" },
                locationPathName = temporary,
                target = BuildTarget.WebGL,
                options = BuildOptions.None,
            });
            if (report == null || report.summary.result != BuildResult.Succeeded)
                throw new InvalidOperationException($"Web build failed: {report?.summary.result}");

            File.WriteAllText(Path.Combine(temporary, "build.json"), "{\"entry\":\"index.html\",\"skytrail\":true,\"adventure\":true,\"park\":true}");
            File.Copy(Path.Combine(project, "OFL-NanumGothic.txt"), Path.Combine(temporary, "OFL-NanumGothic.txt"));
            ReplaceWebBuild(temporary, output, Path.Combine(project, "Library", Path.GetFileName(staging) + "-previous"));
            Debug.Log($"Mochi Chase Web build: {output}");
        }
        finally
        {
            if (Directory.Exists(staging)) Directory.Delete(staging, true);
        }
    }

    private static void ReplaceWebBuild(string source, string output, string backup)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(output));
        bool hadPrevious = Directory.Exists(output);
        if (hadPrevious) Directory.Move(output, backup);
        try
        {
            Directory.Move(source, output);
        }
        catch
        {
            // If restoring fails too, keep the last good build in Library for recovery.
            if (hadPrevious) Directory.Move(backup, output);
            throw;
        }
        if (hadPrevious) Directory.Delete(backup, true);
    }
}
