export default function About() {
  return (
    <div className="animate-fade-in max-w-3xl">
      <div className="animate-slide-up">
        <h1 className="page-heading mb-2">About</h1>
        <p className="page-subheading mb-6">
          How this app works, from image to result, and what to expect.
        </p>
      </div>

      <div className="card-theme p-5 mb-8 bg-primary-50/50 animate-slide-up-delay-1">
        <h2 className="section-title text-base mb-2">Quick overview</h2>
        <p className="text-sm text-stone-600 leading-relaxed">
          You upload or capture a fruit image → the app validates it, preprocesses it, and runs a neural network (ResNet18 or MobileNetV3 backbone + quality, ripeness, and fruit-type heads) → light rules use the model’s predictions and only override when there’s strong evidence → you see quality, ripeness, safety, recommendation, reasons, and a Grad-CAM heatmap. All processing is local; no data is sent externally.
        </p>
      </div>

      <div className="space-y-8">
        {/* How it works - deep dive */}
        <section className="card card-hover p-6 sm:p-8 animate-slide-up-delay-2 border-primary-100/40">
          <h2 className="section-title text-xl mb-4">How this application works (in detail)</h2>
          <p className="text-stone-600 leading-relaxed mb-6">
            The app runs a full pipeline locally: you upload or capture an image, the backend validates it,
            preprocesses it, runs a neural network, applies light post-processing rules when needed, and returns quality, ripeness,
            fruit type, safety, and a recommendation. Here is the flow in detail.
          </p>

          <div className="space-y-6 text-stone-600 text-sm sm:text-base leading-relaxed">
            <div>
              <h3 className="font-semibold text-stone-800 mb-2">1. Image upload and validation</h3>
              <p>
                When you select an image (or capture one from the camera), the frontend sends it to the backend as a file.
                The server checks file size (max 10 MB), format (JPEG, PNG, WebP), and dimensions to avoid extremely large images.
                If validation fails, you see an error; otherwise the image is decoded into a pixel array for processing.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-stone-800 mb-2">2. Image quality checks (warnings only)</h3>
              <p>
                Before running the model, the app runs simple visual checks: <strong>blur</strong> (using Laplacian variance — low values suggest a blurry image)
                and <strong>brightness</strong> (very dark or very bright images may be flagged). These do not change the prediction;
                they only add warnings so you know if the result might be less reliable (e.g. “Image appears blurry”).
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-stone-800 mb-2">3. Preprocessing</h3>
              <p>
                The image is resized and center-cropped to a fixed size (224×224 pixels) so the model always receives the same input dimensions.
                Pixel values are normalized using the same mean and standard deviation as ImageNet (the dataset the backbone was pretrained on).
                This normalization is important for the model to behave correctly. The result is a single tensor (batch of one) that is fed into the network.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-stone-800 mb-2">4. Neural network (model architecture)</h3>
              <p className="mb-2">
                The model has three parts:
              </p>
              <ul className="list-disc pl-5 space-y-1 mb-2">
                <li><strong>Backbone</strong> — By default a ResNet18 feature extractor (optionally MobileNetV3-small for a lighter model). Pretrained on ImageNet and fine-tuned on fruit images. It outputs a feature map that summarizes the visual content of the image.</li>
                <li><strong>Shared head</strong> — A global average pool and a two-layer fully connected block (256 → 256 with ReLU and dropout) that turns the backbone features into a 256-dimensional vector.</li>
                <li><strong>Three task heads</strong> — Three separate linear layers that each take that 256-d vector and output scores (logits) for:
                  <ul className="list-disc pl-5 mt-1 space-y-0.5">
                    <li><strong>Quality</strong>: fresh, damaged, rotten (3 classes)</li>
                    <li><strong>Ripeness</strong>: unripe, ripe, overripe (3 classes)</li>
                    <li><strong>Fruit type</strong>: apple, banana, strawberry (3 classes)</li>
                  </ul>
                </li>
              </ul>
              <p>
                The model runs once per image. The raw outputs are converted to probabilities with softmax, so you get three probability distributions (one per task). The class with the highest probability is the main prediction; light rules may override only when there is strong evidence (e.g. high rotten or damaged probability).
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-stone-800 mb-2">5. Quality and ripeness rules</h3>
              <p>
                The app <strong>trusts the model’s predicted class (argmax)</strong> by default. It overrides only when there is strong evidence: e.g. if rotten probability is high (above ~0.45), the result is set to rotten; if damaged probability is high and fresh is low, the result may be set to damaged. Ripeness follows the same idea. This keeps predictions accurate without over-correcting.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-stone-800 mb-2">6. Safety grade and recommendation</h3>
              <p>
                Safety is not a fourth neural head; it is computed by <strong>rules</strong> from the (possibly adjusted) quality and ripeness labels and their confidence scores. For example: rotten → unsafe; damaged → at best moderate_risk (never “safe”); fresh + high confidence + ripe → safe. The exact formula combines labels and confidences into a score that is mapped to safe, moderate_risk, or unsafe.
                The <strong>recommendation</strong> (eat now, process soon, discard, retake photo) is also rule-based: e.g. unsafe or rotten → discard; moderate_risk or damaged or overripe → process soon; otherwise eat now. So the pipeline is: model outputs → light quality/ripeness override (when needed) → safety and recommendation rules → final result you see.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-stone-800 mb-2">7. Grad-CAM (explainability)</h3>
              <p>
                Grad-CAM (Gradient-weighted Class Activation Mapping) visualizes which parts of the image the model used for its decision. We use the backbone’s last convolutional layer and the gradients of the quality-head logit for the predicted quality class, combine them into a heatmap, and overlay it on the image. Warmer areas had more influence on the quality prediction. Grad-CAM works for both ResNet18 and MobileNetV3. This is for explanation only; it does not change the prediction.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-stone-800 mb-2">8. Response and history</h3>
              <p>
                The backend returns a single JSON object with: fruit type (from the fruit-type head or your manual choice), quality and ripeness (labels and confidence, plus full score arrays), safety, recommendation, human-readable reasons and description, image warnings, Grad-CAM image (base64), and timing breakdown. The frontend displays this on the Results page and stores the scan in history so it appears in History and in Insights (analytics). History is persisted to a file on the server so it survives restarts.
              </p>
            </div>
          </div>
        </section>

        <section className="card card-hover p-6 animate-slide-up border-primary-100/40">
          <h2 className="section-title mb-3">Training the model</h2>
          <p className="text-stone-600 leading-relaxed mb-3">
            The model is trained on images organized by folder (e.g. <code className="bg-stone-100 px-1 rounded text-sm">data/raw/fresh_apple</code>, <code className="bg-stone-100 px-1 rounded text-sm">rotten_banana</code>, <code className="bg-stone-100 px-1 rounded text-sm">damaged_strawberry</code>, or <code className="bg-stone-100 px-1 rounded text-sm">Apple/Fresh</code>, <code className="bg-stone-100 px-1 rounded text-sm">Banana/Rotten</code>). The script <code className="bg-stone-100 px-1 rounded text-sm">python scripts/train_baseline.py</code> uses <strong>ResNet18</strong> by default (or set env <code className="bg-stone-100 px-1 rounded text-sm">FRUIT_BACKBONE=mobilenet_v3_small</code> for a lighter model). It applies augmentations and optional class weights for quality, and saves a checkpoint that includes the backbone name. See the backend <code className="bg-stone-100 px-1 rounded text-sm">DATA.md</code> for dataset sources and folder layout.
          </p>
        </section>

        <section className="card card-hover p-6 animate-slide-up border-primary-100/40">
          <h2 className="section-title mb-3">Limitations</h2>
          <ul className="list-disc pl-5 space-y-2 text-stone-600 text-sm leading-relaxed">
            <li>Detection is based on visual appearance only. The app does not detect chemicals, pesticides, or internal defects.</li>
            <li>The heatmap shows which regions influenced the model; it is not a guarantee of safety or a medical/legal standard.</li>
            <li>Best results with single-fruit, well-lit, in-focus images. Blurry or very dark images may trigger warnings and less reliable predictions.</li>
            <li>If no trained model is loaded, the app runs in demo mode with placeholder predictions; train with the backend script for real use.</li>
          </ul>
        </section>

        <section className="card card-hover p-6 animate-slide-up border-primary-100/40">
          <h2 className="section-title mb-3">Tech stack</h2>
          <p className="text-stone-600 text-sm leading-relaxed">
            <strong>Backend:</strong> FastAPI, PyTorch, torchvision (ResNet18 or MobileNetV3-small), OpenCV and PIL for preprocessing, custom Grad-CAM, file-based scan history. <strong>Frontend:</strong> React, Vite, TypeScript, Tailwind CSS. All processing runs on your machine; no image or result is sent to external services. For dataset sources, training, and model options, see the backend <code className="bg-stone-100 px-1 rounded text-sm">DATA.md</code>.
          </p>
        </section>
      </div>
    </div>
  )
}
