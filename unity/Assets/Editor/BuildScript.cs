using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace StarBattle.Editor
{
    /// <summary>Headless WebGL build, used by CI (GitHub Actions / GameCI).</summary>
    public static class BuildScript
    {
        public static void BuildWebGL()
        {
            PlayerSettings.companyName = "Leon";
            PlayerSettings.productName = "Star Battle";
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.decompressionFallback = true;
            PlayerSettings.runInBackground = true;

            string output = Path.Combine(Directory.GetCurrentDirectory(), "Builds", "WebGL");
            Directory.CreateDirectory(output);
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { "Assets/Scenes/Main.unity" },
                locationPathName = output,
                target = BuildTarget.WebGL,
                options = BuildOptions.None
            });
            if (report.summary.result != BuildResult.Succeeded)
            {
                Debug.LogError($"WebGL build failed: {report.summary.result}");
                EditorApplication.Exit(1);
            }
            Debug.Log($"WebGL build succeeded: {output}");
        }
    }
}
