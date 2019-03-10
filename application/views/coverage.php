<style type="text/css" href="https://cdn.datatables.net/1.10.19/css/jquery.dataTables.min.css" ></style>  
    <section class="probootstrap-xs-hero probootstrap-hero-colored">
      <div class="container">
        <div class="row">
          <div class="col-md-8 text-left probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <h1>EFA Competitions</h1>
            <p>  See table below for the our complete coverage. Also you can see which plan allows you access to which competition </p>
          </div>
        </div>
      </div>
    </section>

    <section class="probootstrap-section probootstrap-bg-white probootstrap-zindex-above-showcase">
      <div class="container"> 
        <!-- END row -->
        <div class="row probootstrap-gutter60">
    <table id="example" class="table table-responsive display" style="width:100%">
        <thead>
            <tr>
                <th>S/N</th>
                <th>Competition Name</th>
                <th>Comp. ID</th>
                <th>Country</th>
                <th>Free</th>
                <th>Standard</th>
                <th>Premium</th>
            </tr>
        </thead>
        <tbody>
            <?php
            foreach ($free as $frii) {
                $myfree[] = $frii->pc_com_id;
                 # code...
             } 
             $j=1; foreach ($competitions as $comp) { ?>
                
            <tr>
                <td><?=$j?></td>
                <td><?=$comp->com_name;?></td>
                <td><?=$comp->com_id;?></td>
                <td><?php echo $comp->c_name; ?></td>
                <td><?php  if(in_array($comp->com_id, $myfree)) { echo '<i class="icon-checkmark"> '; } else { echo 'x';} ?> </td>
                <td> <i class="icon-checkmark"> </i></td>
                <td> <i class="icon-checkmark"> </i></td>
            <?php $j++; }?>
        </tbody>
        <tfoot>
            <tr>
                <th>S/N</th>
                <th>Competition Name</th>
                <th>Country</th>
                <th>Free</th>
                <th>Premium</th>
            </tr>
        </tfoot>
    </table>
          
        </div>
      </div>
    </section>
    