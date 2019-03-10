<style type="text/css" href="https://cdn.datatables.net/1.10.19/css/jquery.dataTables.min.css" ></style>  
    <section class="probootstrap-xs-hero probootstrap-hero-colored">
      <div class="container">
        <div class="row">
          <div class="col-md-8 text-left probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <h1>Documentation</h1>
            <p> Learn how to make API calls using Easy Football API </p>
          </div>
        </div>
      </div>
    </section>
    <!-- <section class="probootstrap-section  probootstrap-zindex-above-showcase">
      <div class="container">
        <div class="row">
          <div class="col-md-9 col-md-offset-2 section-heading probootstrap-animate" data-animate-effect="fadeIn">
            <h2>The EFA Difference</h2>
            <p class="lead">Why another Football API? Well I love the game, and what else? It is difficult to find a single Easy Football API that is easy to use and implement, affordable and comprehensive in one package. So we created EFA to solve this problem; checkout the features below</p>
          </div>
        </div>
      </div>
    </section> -->

    <section class="probootstrap-section probootstrap-bg-white" id="pricing">
      <div class="container">
        <div class="row">
          <div class="col-md-4 col-sm-2 col-xs-4 probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <h1> Content Types </h1>
          </div>
          <div class="col-md-8 col-sm-10 col-xs-8 probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <h3> Content Types </h3>
             <p class="lead">
              REST_Controller supports a bunch of different request/response formats, including XML, JSON and serialised PHP. By default, the class will check the URL and look for a format either as an extension or as a separate segment.
            </p>
            <p>This means your URLs can look like this: <br>
              https://easyfootballapi.com/books.json <br>
              https://easyfootballapi.com/books?format=json <br>
              This can be flaky with URI segments, so the recommend approach is using the HTTP Accept header:<br>

              $ curl -H "Accept: application/json" https://easyfootballapi.com
            </p>
            <h3>Endpoints and Resources</h3>
              See all available endpoints underneath. See Parameter table at the very bottom to see how to pass url parameters and filter results. 

              <table id="example" class="table table-responsive display" style="width:100%">
                <thead>
                    <tr>
                        <th>Endpoint</th>
                        <th>Action</th>
                        <th>URI Parameters</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                      <td>/v1/countries</td>
                      <td>Returns a list of all countries and their IDs</td>
                      <td>limit <br> Format</td>
                    </tr>
                    <tr>
                      <td>/v1/countries/country/{ID}</td>
                      <td>Returns a list of all competitions in a given country</td>
                      <td>limit <br> Format</td>
                    </tr>
                    <tr>
                      <td>/v1/competitions</td>
                      <td>Returns a list of all competitions and their IDs</td>
                      <td>limit <br> Format</td>
                    </tr>
                    <tr>
                      <td>/v1/competitions/competition/{ID}</td>
                      <td>Returns a list of all competitions and their IDs</td>
                      <td></td>
                    </tr>
                    <tr>
                      <td>/v1/competitions/country/{ID}</td>
                      <td>Returns a list of all competitions and their IDs</td>
                      <td>limit <br> Format</td>
                    </tr>

                </tbody>
                <tfoot>
                    <tr>
                        <th>Endpoint</th>
                        <th>Action</th>
                        <th>URI Parameters</th>
                    </tr>
                </tfoot>
              </table>
        </div>
      </div>
    </section>
